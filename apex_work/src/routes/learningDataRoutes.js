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
router.get('/growth',handle(()=>growthSummary()));
router.get('/summary',handle(req=>service.summary(checked(summaryQuery,req.query))));
router.get('/questions',handle(req=>service.listCorpus(checked(corpusQuery,req.query))));
router.get('/dataset',handle(req=>service.listDataset(checked(datasetQuery,req.query))));
router.get('/ai-events',handle(req=>service.listAIEvents(checked(telemetryQuery,req.query))));
router.put('/reviews/:key',writeLimiter,handle(req=>service.reviewQuestion(req.params.key,checked(reviewSchema,req.body),req.user._id)));
router.post('/dataset',writeLimiter,handle(req=>service.addManual(checked(manualSchema,req.body),req.user._id),201));
router.post('/dataset/:key/promote',writeLimiter,handle(req=>service.promoteQuestion(req.params.key),201));
export default router;
