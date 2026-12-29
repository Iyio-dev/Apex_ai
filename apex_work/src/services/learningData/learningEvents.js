import {programmeKey} from '../programmePolicy.js';
import Assessment from '../../models/Assessment.js';
import AIPractice from '../../models/AIPractice.js';
import HybridSet from '../../models/HybridSet.js';
import LearningEvent from '../../models/LearningEvent.js';
import User from '../../models/User.js';
import {enqueueUsage} from './usage.js';

const assessments=['daily','practice','revision','topic'];
const ai={'POST /plans/chat':'chat','POST /evidence/help':'help','POST /overview/generate':'overview'};
const practice=mode=>mode==='revision'?'revision':'practice';
const unique=new Set(['ready','started','submitted','created','generated','scheduled','completed','delivered','recovered']);
export const sharing=user=>user?.role==='student' && !!user.learningSince;

export async function saveEvents(user,events,requestId,at=new Date()){
  if(!sharing(user)||!events.length)return;
  const owner={_id:user._id,role:'student',learningSince:user.learningSince};
  let programme;
  const submission=events.find(e=>e[1]==='submitted');
  if(submission){
    const [feature,,target]=submission;
    const model=feature==='daily'?Assessment:feature==='topic'?HybridSet:AIPractice;
    const filter=feature==='daily'?{day:target}:{_id:target};
    const attempt=await model.findOne({...filter,user:user._id}).select('programme').lean().maxTimeMS(1500).catch(()=>null);
    programme=programmeKey(attempt?.programme)||'unknown';
  }
  const docs=events.map(([feature,action,id])=>{
    const target=String(id||requestId);
    const key=[user._id,+user.learningSince,feature,action,unique.has(action)?target:requestId].join(':');
    return {user:user._id,consent:user.learningSince,feature,action,target,key,at,programme};
  });
  await LearningEvent.bulkWrite(docs.map(doc=>({updateOne:{
    filter:{key:doc.key},update:{$setOnInsert:doc},upsert:true
  }})),{ordered:false});
  if(!await User.exists(owner).maxTimeMS(2000)){
    await LearningEvent.deleteMany({user:user._id,consent:user.learningSince});
  }
}

// Use outcome metadata only. Never copy prompts, answers, titles or feedback text.
export function classify(route,params,meta,result,failed=false){
  const events=[];
  const add=(feature,action,id)=>events.push([feature,action,id]);
  const id=result?._id;
  if(ai[route]){
    add(ai[route],'requested');
    add(ai[route],failed?'failed':'delivered');
    return events;
  }
  const daily=route==='GET /assessments/daily';
  const generate=route==='POST /practice/generate';
  const more=route==='POST /practice/:id/continue';
  const topic=route==='POST /:topic';
  if(daily||generate||more||topic){
    const feature=daily?'daily':topic?'topic':practice(result?.mode||meta.mode);
    if(!more)add(feature,'requested');
    if(failed||result?.generationStatus==='cancelled'||result?.ready===false)add(feature,'failed');
    else if(!result?.submitted && !result?.submittedAt && result?.generationStatus!=='generating'){
      const target=daily?result.day:topic?result.setId:id;
      if(target)add(feature,'ready',target);
    }
    return events;
  }
  const submitted={'POST /assessments/daily':'daily','POST /practice/:id/submit':practice(result?.mode||meta.mode),'POST /:topic/:setId/submit':'topic'}[route];
  if(submitted){
    add(submitted,failed?'submissionFailed':'submitted',failed?undefined:result?.day||params.setId||params.id);
    return events;
  }
  if(failed){
    if(['POST /plans/generate','POST /plans/ai-generate'].includes(route))add('plan','failed');
    return events;
  }
  switch(route){
    case 'PUT /:topic/:setId': if(meta.answered)add('topic','started',params.setId);break;
    case 'GET /:topic/:setId':
      if(result?.state==='active'&&result.answered)add('topic','resumed',params.setId);
      else if(result?.state==='submitted')add('history','opened');
      break;
    case 'POST /plans': case 'POST /plans/generate': case 'POST /plans/ai-generate':
      add('plan',route==='POST /plans'?'created':'generated',id);
      for(const a of result.activities||[])add('session','scheduled',a._id);
      break;
    case 'PATCH /plans/:id':add('plan','edited',params.id);break;
    case 'DELETE /plans/:id':add('plan','deleted',params.id);break;
    case 'POST /plans/:id/activities':add('session','scheduled',id);break;
    case 'DELETE /plans/:id/activities/:activityId':add('session','deleted',params.activityId);break;
    case 'POST /plans/:id/activities/:activityId/reschedule':
      add('session','rescheduled',params.activityId);
      add('session','recovered',params.activityId);
      if(meta.continuation)add('session','scheduled',meta.continuation);
      break;
    case 'PATCH /plans/:id/activities/:activityId':
      for(const action of meta.transitions||[])add('session',action,params.activityId);
      break;
    case 'PUT /progress/:topicId':add('progress','saved');break;
    case 'GET /assessments/results/:day':add('history','opened');break;
  }
  return events;
}

export function capture(req,result,failed=false){
  if(!sharing(req.user))return;
  if(!req.baseUrl?.includes('/academic'))return;
  const route=req.method+' '+req.route?.path;
  const meta={mode:req.body?.mode,transitions:req.learningTransitions,continuation:req.continuation,
    answered:route==='PUT /:topic/:setId' && req.body.answers?.some(a=>a!==null)};
  const {user,id,params}=req;
  const at=new Date();
  enqueueUsage(async()=>{
    if(failed && ['POST /practice/:id/submit','POST /practice/:id/continue'].includes(route)){
      const {default:Practice}=await import('../../models/AIPractice.js');
      if(!/^[a-f\d]{24}$/i.test(params.id))return;
      const attempt=await Practice.findOne({_id:params.id,user:user._id}).select('mode').lean();
      if(!attempt)return;
      meta.mode=attempt.mode;
    }
    const events=classify(route,params,meta,result,failed);
    await saveEvents(user,events,id,at);
  });
}

export async function clearStaleLearning(){
  const rows=await LearningEvent.aggregate([
    {$lookup:{from:User.collection.name,localField:'user',foreignField:'_id',as:'owner',
      pipeline:[{$project:{learningSince:1,role:1}}]}},
    {$match:{$or:[{'owner.role':{$ne:'student'}},{$expr:{$ne:['$consent',{$first:'$owner.learningSince'}]}}]}},
    {$limit:1000},{$project:{_id:1}}
  ]).option({maxTimeMS:5000});
  if(rows.length)await LearningEvent.deleteMany({_id:{$in:rows.map(r=>r._id)}});
}
export {assessments};
