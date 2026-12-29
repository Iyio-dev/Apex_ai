import {capture,sharing} from '../services/learningData/learningEvents.js';
import asyncHandler from "../utils/asyncHandler.js";
import * as s from "../services/academicService.js";
import { analyzeAcademicProfile } from "../services/aiService.js";
import { recordActivity } from "../services/activityService.js";
import AppError from "../utils/AppError.js";
import {programmeLabel,sameAcademicSelection} from "../services/programmePolicy.js";
import {studentScope} from "../services/studentScope.js";
import {loadTopicEvidence} from "../services/learningData/loadEvidence.js";
import LearningAnalysis from "../models/LearningAnalysis.js";

export const handle = (fn, status = 200) =>
  asyncHandler(async (req, res) => {
    let result;
    try { result = await fn(req, res); }
    catch(error){ capture(req,null,true); throw error; }
    capture(req,result);
    if(sharing(req.user) && ['/plans/chat','/evidence/help','/overview/generate'].includes(req.route?.path)){
      result={...(result?.toObject?.() ?? result),feedbackId:req.id};
    }
    await recordActivity(req, result);
    res.status(status).json({ success: true, data: result ?? null });
  });
export const analyze = handle(async (req) => {
  const scope=await studentScope(req.user._id);
  const {profile}=scope;
  if (!profile) throw new AppError("Create an academic profile first", 400);
  const evidence=await loadTopicEvidence(req.user._id,scope.topics);
  const result = await analyzeAcademicProfile({
    practiceEvidence:[...evidence.values()].slice(0,100).map(e=>({...e,topic:scope.records.flatMap(s=>s.topics).find(t=>String(t._id)===e.topicId)?.name})),
    profile: {
      programme: programmeLabel(profile.programme), subjects: profile.subjects, goal: profile.goal,
      weeklyHours: profile.weeklyHours, strengths: profile.strengths, weaknesses: profile.weaknesses,
    },
    statistics: await s.stats(req.user._id,profile).then(({topicMastery, programme, ...summary}) => ({
      ...summary,
      // Outside OAU, available topics do not measure what a class has studied.
      syllabus: programme === "oau_jupeb" ? summary.syllabus : { total: summary.syllabus.total },
      topicMastery: topicMastery.map(({understanding, lectureCovered}) => ({understanding, lectureCovered})),
    })),
  });
  if(!sameAcademicSelection(profile,await s.profile(req.user._id)))throw new AppError("Academic profile changed. Run the analysis again.",409);
  // Store the validated output under the learner account without duplicating the prompt.
  try { await LearningAnalysis.create({user:req.user._id,subjects:profile.subjects,result}); }
  catch { console.warn("Learning analysis persistence failed",{requestId:req.id}); }
  return result;
});
