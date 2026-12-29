import {basic} from "../services/bankValidation.js";
import {z} from "zod";
import {MAX_SUBJECTS,validSubjectCount,SUBJECT_COUNT_MESSAGE} from "../services/subjectPolicy.js";
const id=z.string().regex(/^[a-f\d]{24}$/i);
export const subject=z.string().trim().min(1).max(100);
const activity=z.object({subject,topic:id,title:z.string().min(1),date:z.coerce.date(),estimatedMinutes:z.number().int().positive(),priority:z.enum(["low","medium","high"]).optional(),personalSubtopics:z.array(z.string().trim().min(1).max(160)).max(30).optional(),personalObjectives:z.array(z.string().trim().min(1).max(240)).max(30).optional(),interestNote:z.string().max(500).optional()}).strict();
export const profileSchema=z.object({programme:z.string().min(1).optional(),subjects:z.array(subject).refine(validSubjectCount,SUBJECT_COUNT_MESSAGE).optional(),goal:z.string().max(500).optional(),examDate:z.coerce.date().optional(),weeklyHours:z.number().min(0).max(168).optional(),strengths:z.array(z.string()).optional(),weaknesses:z.array(z.string()).optional()}).strict();
export const progressSchema=z.object({understanding:z.number().min(0).max(5).optional()}).strict().refine(x=>Object.keys(x).length>0);
export const syllabusSchema=z.object({programme:z.string().min(1),subject,description:z.string().optional(),topics:z.array(z.object({_id:id.optional(),name:z.string().min(1),description:z.string().optional(),courseCode:z.string().max(40).optional(),courseTitle:z.string().optional(),difficulty:z.enum(["easy","medium","hard"]).optional(),estimatedHours:z.number().min(0).optional(),lectureCovered:z.boolean().optional(),predictedNext:z.boolean().optional(),objectives:z.array(z.string().trim().min(1).max(240)).max(30).optional(),requiredSkills:z.array(z.string().trim().min(1).max(240)).max(30).optional(),questionTypes:z.array(z.string().trim().min(1).max(120)).max(20).optional(),subtopics:z.array(z.object({_id:id.optional(),name:z.string().min(1),description:z.string().optional(),objectives:z.array(z.string().trim().min(1).max(240)).max(30).optional()})).optional()}))}).strict();
export const syllabusArchiveSchema=z.array(syllabusSchema).min(1).max(100);
export const planSchema=z.object({name:z.string().min(1),activities:z.array(activity).default([])}).strict();
export const planPatchSchema=z.object({name:z.string().min(1).optional()}).strict();
export const activitySchema=activity;
export const activityPatchSchema=activity.partial().extend({studyState:z.enum(["running","paused"]).optional(),status:z.enum(["scheduled","completed","partial","skipped"]).optional(),actualMinutes:z.number().min(0).optional(),understanding:z.number().min(0).max(5).optional(),feedback:z.string().max(1000).optional(),personalSubtopics:z.array(z.string().trim().min(1).max(160)).max(30).optional(),personalObjectives:z.array(z.string().trim().min(1).max(240)).max(30).optional(),interestNote:z.string().max(500).optional()}).strict();
export const questionSchema=basic;
export const questionPatch=basic.partial().extend({version:z.number().int().nonnegative().optional()})
 .refine(body=>Object.keys(body).some(k=>k!=='version'),'Choose a field to edit.');
export const submissionSchema=z.object({answers:z.array(z.object({question:z.string().trim().min(1),answer:z.string().trim().min(1)})).min(1).max(5)}).strict();
export const generationSchema=z.object({days:z.number().int().min(1).max(30).default(7),startDate:z.coerce.date().optional()}).strict();

export const aiPlanSchema=z.object({
 studyDates:z.array(z.iso.date()).max(30).optional(),
 days:z.union([z.literal(7),z.literal(14),z.literal(30)]),focusSubjects:z.array(subject).max(MAX_SUBJECTS).default([]),minutesPerDay:z.number().int().min(15).max(240),breakDays:z.array(z.number().int().min(0).max(6)).max(6).refine(x=>new Set(x).size===x.length),learningStyle:z.enum(["balanced","short-sessions","deep-focus"]).default("balanced"),goal:z.string().trim().max(300).default(""),focusTopicIds:z.array(id).max(60).default([]),interestNote:z.string().trim().max(500).default(""),academicGoal:z.string().max(160).default(""),learningObstacle:z.array(z.string().max(100)).max(8).default([]),topicSituation:z.string().max(120).default(""),planFormat:z.string().max(100).default(""),deadlineType:z.string().max(100).default(""),deadlineDate:z.union([z.literal(""),z.iso.date()]).default(""),availability:z.string().max(100).default(""),flexible:z.boolean().default(false)}).strict();
