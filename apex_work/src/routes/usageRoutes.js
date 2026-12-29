import {incrementTraffic} from '../services/learningData/traffic.js';
import LearningEvent from '../models/LearningEvent.js';
import User from '../models/User.js';
import Assessment from '../models/Assessment.js';
import AIPractice from '../models/AIPractice.js';
import {saveEvents,sharing} from '../services/learningData/learningEvents.js';

import {Router} from 'express';
import {z} from 'zod';
import {rateLimit} from 'express-rate-limit';
import auth from '../middleware/authMiddleware.js';
import validate from '../middleware/validateRequest.js';
import asyncHandler from '../utils/asyncHandler.js';
import {writeLimiter} from '../middleware/rateLimiters.js';
import {enqueueUsage,recordAccount,recordPublic,publicEvent,setUsage} from '../services/learningData/usage.js';
import UsageEvent from '../models/UsageEvent.js';

const router=Router();
const accepted=res=>res.status(202).json({success:true});
router.use(rateLimit({windowMs:60000,limit:60}));
// This endpoint can only increment the anonymous page-load counter.
router.post('/load',validate(z.object({}).strict()),asyncHandler(async(req,res)=>{
  const ok=await incrementTraffic('loads');
  res.sendStatus(ok?204:503);
}));
router.post('/public',validate(publicEvent),asyncHandler(async(req,res)=>{
  await recordPublic(req.body);
  res.json({success:true});
}));
router.post('/forget',validate(z.object({visits:z.array(z.uuid()).max(100)}).strict()),asyncHandler(async(req,res)=>{
  const keys=req.body.visits.flatMap(v=>[v+':visit',v+':download']);
  await UsageEvent.deleteMany({key:{$in:keys},kind:{$in:['visit','download']}});
  res.json({success:true});
}));
router.use(auth,writeLimiter,(req,res,next)=>req.user.role==='student'?next():res.sendStatus(403));
router.put('/consent',validate(z.object({enabled:z.boolean()}).strict()),asyncHandler(async(req,res)=>{
  await setUsage(req.user,req.body.enabled);
  res.json({success:true,enabled:req.body.enabled});
}));
router.post('/workspace',validate(z.object({}).strict()),(req,res)=>{
  enqueueUsage(()=>recordAccount(req.user,'workspace',req.id));
  accepted(res);
});


router.put('/learning',validate(z.object({enabled:z.boolean()}).strict()),asyncHandler(async(req,res)=>{
  const user=req.user._id;
  if(req.body.enabled){
    await User.updateOne({_id:user,role:'student',learningSince:null},{$set:{learningSince:new Date()}});
  }else{
    await User.updateOne({_id:user},{$unset:{learningSince:1}});
    await LearningEvent.deleteMany({user});
  }
  res.json({success:true,enabled:req.body.enabled});
}));

const signal=z.discriminatedUnion('kind',[
  z.object({kind:z.literal('daily'),day:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).strict(),
  z.object({kind:z.literal('practice'),id:z.string().regex(/^[\da-f]{24}$/)}).strict(),
  z.object({kind:z.enum(['plan','syllabus','revision','reminder','history'])}).strict()
]);
router.post('/interaction',validate(signal),asyncHandler(async(req,res)=>{
  const {kind,day,id}=req.body;
  const user=req.user;
  if(!sharing(user))return accepted(res);
  const at=new Date();
  const requestId=req.id;
  enqueueUsage(async()=>{
    let event=[kind,'opened'];
    if(kind==='daily'||kind==='practice'){
      const query=kind==='daily'?Assessment.findOne({user:user._id,day}):AIPractice.findOne({_id:id,user:user._id});
      const row=await query.select('mode submittedAt generationStatus').lean().maxTimeMS(2000);
      if(!row || row.submittedAt || ['generating','cancelled'].includes(row.generationStatus))return;
      const feature=row.mode==='revision'?'revision':kind;
      const target=day||id;
      const prior=await LearningEvent.exists({user:user._id,consent:user.learningSince,feature,target,action:'started'});
      event=[feature,prior?'resumed':'started',target];
    }
    await saveEvents(user,[event],requestId,at);
  });
  accepted(res);
}));

router.post('/rating',validate(z.object({response:z.uuid(),helpful:z.boolean()}).strict()),asyncHandler(async(req,res)=>{
  const user=req.user;
  const {response,helpful}=req.body;
  if(!sharing(user))return res.status(403).json({success:false});
  const delivered=await LearningEvent.findOne({user:user._id,consent:user.learningSince,feature:{$in:['chat','help','overview']},action:'delivered',target:response}).select('feature').lean();
  if(!delivered)return res.status(404).json({success:false});
  await LearningEvent.updateOne({key:'rating:'+response},{$setOnInsert:{
    user:user._id,consent:user.learningSince,feature:delivered.feature,target:response,at:new Date(),
    action:helpful?'helpful':'unhelpful'
  }},{upsert:true});
  if(!await User.exists({_id:user._id,learningSince:user.learningSince})){
    await LearningEvent.deleteOne({key:'rating:'+response});
  }
  res.json({success:true});
}));

router.put('/outcomes',validate(z.object({enabled:z.boolean()}).strict()),asyncHandler(async(req,res)=>{
  const filter={_id:req.user._id,role:'student'};
  if(req.body.enabled)await User.updateOne({...filter,outcomesSince:null},{$set:{outcomesSince:new Date()}});
  else await User.updateOne(filter,{$unset:{outcomesSince:1}});
  res.json({success:true,enabled:req.body.enabled});
}));

export default router;
