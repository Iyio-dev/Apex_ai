import {manual,stemKey} from "../bankValidation.js";
import {archive,bankFields,checkDuplicate} from "../questionBank.js";
import mongoose from 'mongoose';
import Assessment from '../../models/Assessment.js';
import AIPractice from '../../models/AIPractice.js';
import Syllabus from '../../models/Syllabus.js';
import StudyPlan from '../../models/StudyPlan.js';
import AcademicOverview from '../../models/AcademicOverview.js';
import AcademicProfile from '../../models/AcademicProfile.js';
import TopicProgress from '../../models/TopicProgress.js';
import Question from '../../models/Question.js';
import Activity from '../../models/Activity.js';
import LearningAIEvent from '../../models/LearningAIEvent.js';
import LearningAnalysis from '../../models/LearningAnalysis.js';
import LearningQuestionReview from '../../models/LearningQuestionReview.js';
import AppError from '../../utils/AppError.js';
import {SOURCES,sourceStages,enrichStages,escapeRegex} from './questionPipeline.js';
import {dates} from './validation.js';
import {curriculumKey,programmeKey,programmeLabel} from '../programmePolicy.js';
import {questionFingerprint} from './fingerprint.js';
const bad=(message,status=400)=>{throw new AppError(message,status);};
const collections=()=>({syllabus:Syllabus.collection.name,review:LearningQuestionReview.collection.name});
const sourceModel=source=>source==='daily'?Assessment:AIPractice;
let indexReady;
// Fail closed on editorial writes if the unique indexes cannot be established.
// Never use syncIndexes(), which could delete existing production indexes.
export async function ensureEditorialIndexes(){
 if(!indexReady)indexReady=Promise.all([LearningQuestionReview.createIndexes(),Question.createIndexes()]).catch(()=>{indexReady=null;throw new AppError("Data-engine indexes are unavailable. Ask the operator to verify database permissions and indexes.",503,"DATA_ENGINE_INDEXES_UNAVAILABLE");});
 await indexReady;
}
const execute=(model,pipeline)=>model.aggregate(pipeline).allowDiskUse(true).option({maxTimeMS:15000}).exec();
const paging=(rows,total,offset,limit)=>({results:rows,pagination:{total,offset,limit,hasNextPage:offset+rows.length<total,hasPrevPage:offset>0}});
function corpusPipeline(options={}){
 const sources=options.source?[options.source]:SOURCES;
 const filters={...options,dateRange:dates(options)};
 const [first,...rest]=sources;
 return {model:sourceModel(first),pipeline:[...sourceStages(first,filters),...rest.map(source=>({$unionWith:{coll:sourceModel(source).collection.name,pipeline:sourceStages(source,filters)}})),...enrichStages(collections(),options)]};
}
export async function listCorpus(options){
 const {model,pipeline}=corpusPipeline(options);
 const {offset,limit}=options;
 const [result]=await execute(model,[...pipeline,{$facet:{rows:[{$sort:{createdAt:-1,key:1}},{$skip:offset},{$limit:limit}],total:[{$count:'n'}]}}]);
 return paging((result?.rows||[]).map(row=>({...row,programme:row.programme?programmeLabel(row.programme):null})),result?.total?.[0]?.n||0,offset,limit);
}
export function parseKey(key){
 if(typeof key!=='string'||key.length>75)bad('Invalid question reference');
 const match=/^(daily|objective|revision):([a-f\d]{24}):(\d{1,6})$/i.exec(key);
 if(!match||!SOURCES.includes(match[1]))bad('Invalid question reference');
 return {source:match[1],attemptId:new mongoose.Types.ObjectId(match[2]),questionIndex:Number(match[3])};
}
async function originalQuestion(key){
 const filters=parseKey(key);
 const {model,pipeline}=corpusPipeline(filters);
 const [row]=await execute(model,[...pipeline,{$limit:1}]);
 if(!row||row.key!==key)bad('Stored question not found',404);
 return row;
}
const publicReview=record=>{const obj=record.toObject?record.toObject():{...record};delete obj.reviewedBy;delete obj.__v;delete obj._id;delete obj.fingerprint;return obj;};
async function verifiedTopic(topicId,subject){
 if(!/^[a-f\d]{24}$/i.test(topicId||''))bad('This question has no current syllabus topic. Use Add example to assign it to a current topic.',409);
 const record=await Syllabus.findOne({'topics._id':topicId}).lean();
 const topic=record?.topics.find(t=>String(t._id)===topicId);
 if(!topic||record.subject!==subject)bad('The question topic does not match a current syllabus subject.',409);
 return {topicId:String(topic._id),subject:record.subject,topicName:topic.name};
}
// Only curated content can cross into the bank. Neither an attempt nor a
// provider response is a bank document. Preserve the source link for withdrawal.
async function queueCandidate(row, original, session){
 const {key,topicId,subject,curated:q}=row;
 if(!q||!row.privacyConfirmed||row.status!=='approved')bad('Approve this question before adding it to the question bank.',409);
 if(original?.fromBank)return {reason:'bank'};
 const prior=await Question.findOne({learningSourceKey:key}).session(session);
 if(prior)return {bank:prior};
 const records=await Syllabus.find({'topics._id':topicId}).limit(2).session(session).lean();
 const syllabus=records[0],programme=programmeKey(syllabus?.programme);
 if(records.length!==1||!programme||syllabus.subject!==subject||
    (original?.programme && curriculumKey(programmeKey(original.programme))!==programme))
   bad('Check the current programme, subject and topic before approval.',409);
 const parsed=manual.safeParse({subject,topic:String(topicId),text:q.text,options:[...q.options],
   correctAnswer:q.options[q.correctIndex],explanation:q.explanation,difficulty:row.difficulty});
 if(!parsed.success)bad('Check the question, answer and four distinct options before approval.',409);
 const data=parsed.data;
 data.stemKey=stemKey(data);
 if(await Question.exists({stemKey:data.stemKey}).session(session))return {reason:'duplicate'};
 try{await checkDuplicate(data,null,session);}
 catch(error){if(error instanceof AppError&&error.statusCode===409)return {reason:'duplicate'};throw error;}
 const topic=syllabus.topics.find(t=>String(t._id)===String(topicId));
 const objective=q.objective?.trim();
 const matches=topic.subtopics.filter(sub=>sub.objectives.some(x=>x.trim()===objective));
 const atTopic=topic.objectives.some(x=>x.trim()===objective);
 data.metadata={programme,origin:row.source==='manual'?'manual':'ai_generated',
   ...(objective&&(atTopic||matches.length)?{objective}:{}),
   ...(!atTopic&&matches.length===1?{subtopic:matches[0]._id}:{})};
 const [bank]=await Question.create([{...data,learningSourceKey:key,status:'pending'}],{session});
 return {bank};
}

// Transactions prevent an approval being committed without its queue entry.
// A concurrent insert may win a unique index race. Re-read on a fresh snapshot.
async function editorialWrite(work){
 for(let attempt=0;;attempt++){
  try{return await Question.db.transaction(work);}
  catch(error){
   if(error.code!==11000)throw error;
   if(error.keyPattern?.fingerprint||error.keyValue?.fingerprint)bad('An equivalent approved question already exists for this topic.',409);
   if(attempt>=1)bad('Concurrent review. Reload and retry.',409);
  }
 }
}
async function saveReview(key,source,metadata,body,actor,original){
 await ensureEditorialIndexes();
 const {privacyConfirmed,...fields}=body;
 const update={...fields,source,...metadata,privacyConfirmed:fields.status==='approved'&&privacyConfirmed,reviewedBy:actor,reviewedAt:new Date()};
 if(fields.status==='approved')update.fingerprint=questionFingerprint(metadata.topicId,fields.curated);
 // Unapproving immediately removes this example from the exportable dataset.
 const patch={$set:update,$setOnInsert:{key}};
 if(fields.status!=='approved')patch.$unset={fingerprint:1};
 if(!fields.curated){delete update.curated;patch.$unset={...patch.$unset,curated:1};}
 if(fields.status!=='approved'){
  return Question.db.transaction(async session=>{
   const saved=await LearningQuestionReview.findOneAndUpdate({key},patch,{session,new:true,upsert:true,runValidators:true,setDefaultsOnInsert:true});
   const copy=await Question.findOne({learningSourceKey:key}).select(bankFields+' +history').session(session);
   if(copy&&copy.status!=='revoked'){
    archive(copy);
    copy.status='revoked';
    copy.decision={actor,at:new Date(),note:'Learning example withdrawn'};
    await copy.save({session});
   }
   return publicReview(saved);
  });
 }
 return editorialWrite(async session=>{
  const saved=await LearningQuestionReview.findOneAndUpdate({key},patch,{session,new:true,upsert:true,runValidators:true,setDefaultsOnInsert:true});
  const {bank,reason}=await queueCandidate(saved,original,session);
  return {...publicReview(saved),bankStatus:bank?.status||reason||'legacy'};
 });
}
export async function reviewQuestion(key,body,actor){
 if(/^manual:[a-f\d]{24}$/.test(key)){
  const row=await LearningQuestionReview.findOne({key,source:'manual'}).lean();
  if(!row)bad('Manual example not found',404);
  const meta={subject:row.subject,topicId:row.topicId,topicName:row.topicName};
  if(body.status==='approved')Object.assign(meta,await verifiedTopic(row.topicId,row.subject));
  return saveReview(key,'manual',meta,{...body,curated:body.curated||row.curated},actor);
 }
 const row=await originalQuestion(key);
 if(body.status==='approved'&&!['ready','submitted'].includes(row.state))bad('Only finalized assessment questions can be approved.',409);
 const meta={subject:row.subject,topicId:row.topicId,topicName:row.topicName};
 if(body.status==='approved')Object.assign(meta,await verifiedTopic(row.topicId,row.subject));
 return saveReview(key,row.source,meta,body,actor,row);
}
export async function addManual(body,actor){
 const {topicId,subject,...fields}=body;
 const meta=await verifiedTopic(topicId,subject);
 return saveReview(`manual:${new mongoose.Types.ObjectId()}`,'manual',meta,{...fields,status:'approved'},actor);
}
export async function listDataset(options){
 const {offset,limit,subject,source,difficulty,search,status='approved'}=options;
 const filter={...(status!=='all'?{status}:{}),curated:{$exists:true},...(subject?{subject}:{}),...(source?{source}:{}),...(difficulty?{difficulty}:{})};
 if(search){const rx={$regex:escapeRegex(search),$options:'i'};filter.$or=[{'curated.text':rx},{topicName:rx},{tags:rx}];}
 const [rows,total]=await Promise.all([LearningQuestionReview.find(filter).select('-reviewedBy -__v').sort({reviewedAt:-1,key:1}).skip(offset).limit(limit).lean(),LearningQuestionReview.countDocuments(filter)]);
 return paging(rows.map(publicReview),total,offset,limit);
}
export async function promoteQuestion(key){
 await ensureEditorialIndexes();
 if(!/^manual:[a-f\d]{24}$/.test(key))parseKey(key);
 const original=key.startsWith('manual:')?null:await originalQuestion(key);
 return editorialWrite(async session=>{
  const row=await LearningQuestionReview.findOne({key,status:'approved'}).session(session).lean();
  if(!row)bad('Approve this question before adding it to the question bank.',409);
  const {bank}=await queueCandidate(row,original,session);
  if(!bank)bad('An equivalent bank question already exists. Review the existing copy.',409);
  return {id:bank._id,subject:bank.subject,text:bank.text};
 });
}
export async function listAIEvents(options){
 const {offset,limit,feature,provider,outcome}=options;
 const range=dates(options);
 const filter={...(range?{createdAt:range}:{}),...(feature?{feature}:{}),...(provider?{provider}:{}),...(outcome?{outcome}:{})};
 const [rows,total]=await Promise.all([LearningAIEvent.find(filter).sort({createdAt:-1,_id:-1}).skip(offset).limit(limit).lean(),LearningAIEvent.countDocuments(filter)]);
 return paging(rows,total,offset,limit);
}
export async function summary(options={}){
 const range=dates(options);const dateFilter=range?{createdAt:range}:{};
 const {model,pipeline}=corpusPipeline(options);
 const [questionGroups,topicRows,reviewCounts,aiGroups,profileGroups,plans,overviews,analyses,progress,bank,activities]=await Promise.all([
  execute(model,[...pipeline,{$group:{_id:{source:'$source',outcome:'$outcome',state:'$state',review:'$reviewStatus'},count:{$sum:1}}}]),
  execute(model,[...pipeline,{$group:{_id:{subject:'$subject',topicId:'$topicId',topic:'$topicName'},programme:{$first:'$programme'},questions:{$sum:1},answered:{$sum:{$cond:[{$in:['$outcome',['correct','incorrect']]},1,0]}},correct:{$sum:{$cond:[{$eq:['$outcome','correct']},1,0]}}}},{$sort:{answered:-1,questions:-1,'_id.subject':1,'_id.topic':1}},{$limit:100}]),
  execute(LearningQuestionReview,[...(range?[{$match:{reviewedAt:range}}]:[]),{$group:{_id:'$status',count:{$sum:1}}}]),
  execute(LearningAIEvent,[{$match:dateFilter},{$group:{_id:{provider:'$provider',feature:'$feature',outcome:'$outcome'},events:{$sum:1},requests:{$sum:'$requests'},avgDurationMs:{$avg:'$durationMs'},inputTokens:{$sum:'$inputTokens'},outputTokens:{$sum:'$outputTokens'}}},{$sort:{'_id.provider':1,'_id.feature':1,'_id.outcome':1}}]),
  execute(AcademicProfile,[{$group:{_id:{$size:{$ifNull:['$subjects',[]]}},count:{$sum:1}}},{$sort:{_id:1}}]),
  execute(StudyPlan,[{$match:dateFilter},{$project:{source:1,activities:{$ifNull:['$activities',[]]}}},{$group:{_id:'$source',plans:{$sum:1},sessions:{$sum:{$size:'$activities'}},completed:{$sum:{$size:{$filter:{input:'$activities',as:'a',cond:{$eq:['$$a.status','completed']}}}}},minutes:{$sum:{$sum:'$activities.actualMinutes'}}}}]),
  AcademicOverview.countDocuments(dateFilter),LearningAnalysis.countDocuments(dateFilter),TopicProgress.countDocuments(),Question.countDocuments(),Activity.countDocuments(dateFilter)
 ]);
 const count=(predicate)=>questionGroups.filter(predicate).reduce((sum,x)=>sum+x.count,0);
 const answered=count(g=>['correct','incorrect'].includes(g._id.outcome)),correct=count(g=>g._id.outcome==='correct');
 return {questions:count(()=>true),answered,correct,accuracy:answered?Math.round(correct/answered*1000)/10:null,questionGroups,topicRows:topicRows.map(row=>({...row,programme:row.programme?programmeLabel(row.programme):null})),reviewCounts,aiGroups,profileGroups,plans,overviews,analyses,progress,bank,activities,retentionDays:90};
}
