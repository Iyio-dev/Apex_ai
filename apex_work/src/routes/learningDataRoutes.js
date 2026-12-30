import {systemHealth} from '../services/learningData/systemHealth.js';
import {reliability} from '../services/learningData/reliability.js';
import {trafficReport} from '../services/learningData/traffic.js';
import {studentActivity} from '../services/learningData/studentActivity.js';
import {outcomesReport} from '../services/learningData/outcomes.js';
import {retention,eventGroups,retentionQuery} from '../services/learningData/retention.js';
import {learningReport} from '../services/learningData/learningReport.js';
import {usageReport} from '../services/learningData/usage.js';
import {growthSummary} from '../services/learningData/growthMetrics.js';
import bankRoutes from "./bankRoutes.js";
import {Router} from 'express';
import auth from '../middleware/authMiddleware.js';
import admin from '../middleware/adminMiddleware.js';
import {writeLimiter} from '../middleware/rateLimiters.js';
import {handle} from '../controllers/academicController.js';
import AppError from '../utils/AppError.js';
import * as service from '../services/learningData/learningDataService.js';
import {corpusQuery,telemetryQuery,datasetQuery,reviewSchema,manualSchema,summaryQuery} from '../services/learningData/validation.js';
const router=Router();
router.use(auth,admin);
router.use("/bank",bankRoutes);
// Queries and writes use strict validation. Never expose raw MongoDB filters.
const checked = (schema, value) => {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError('Check the fields and filters, then try again.', 400, 'VALIDATION_ERROR');
  return result.data;
};
router.get('/access',handle(()=>({allowed:true})));
router.get('/retention',handle(req=>retention(checked(retentionQuery,req.query).days)));
router.get('/event-groups',handle(req=>eventGroups(checked(retentionQuery,req.query).days)));
router.get('/outcomes',handle(()=>outcomesReport()));
router.get('/learning',handle(()=>learningReport()));
router.get('/usage',handle(async()=>{
  const now=new Date();
  const [usage,traffic]=await Promise.all([usageReport(now),trafficReport(now).catch(()=>null)]);
  return {...usage,traffic};
}));
router.get('/student-activity',(req,res,next)=>{
  res.set('Cache-Control','private, no-store');
  next();
},handle(()=>studentActivity()));
router.get('/growth',handle(async()=>{
  const now=new Date();
  const [growth,traffic]=await Promise.all([growthSummary(now),trafficReport(now).catch(()=>null)]);
  return {...growth,traffic};
}));
router.get('/summary',handle(req=>service.summary(checked(summaryQuery,req.query))));
router.get('/questions',handle(req=>service.listCorpus(checked(corpusQuery,req.query))));
router.get('/dataset',handle(req=>service.listDataset(checked(datasetQuery,req.query))));
router.get('/system-health',handle(()=>systemHealth()));
router.get('/reliability',handle(()=>reliability()));
router.get('/ai-events',handle(req=>service.listAIEvents(checked(telemetryQuery,req.query))));
router.put('/reviews/:key',writeLimiter,handle(req=>service.reviewQuestion(req.params.key,checked(reviewSchema,req.body),req.user._id)));
router.post('/dataset',writeLimiter,handle(req=>service.addManual(checked(manualSchema,req.body),req.user._id),201));
router.post('/dataset/:key/promote',writeLimiter,handle(req=>service.promoteQuestion(req.params.key),201));
export default router;
