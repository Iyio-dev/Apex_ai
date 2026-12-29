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
export default router;
