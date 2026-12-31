import {archive,bankFields,prepareManual,visibleBank} from "./questionBank.js";
import {SUBJECTS,validSubjectCount,SUBJECT_COUNT_MESSAGE} from "./subjectPolicy.js";
import {coveredScope, coveredProfileTopics} from "./curriculumScope.js";
import {findStudentSyllabuses} from "./syllabusLookupService.js";
import {studentScope,scopedPlan,scopedAssessment,requireTopic} from "./studentScope.js";
import {curriculumKey, DEFAULT_PROGRAMME, PROGRAMMES, profileProgramme, programmeKey, programmeLabel, programmeRecords} from "./programmePolicy.js";
import {dailyForScope} from "./scopeFilters.js";
export {programmeCatalogue} from "./syllabusLookupService.js";
import {latestOverview} from "./academicOverviewService.js";
import AcademicProfile from "../models/AcademicProfile.js";
import Syllabus from "../models/Syllabus.js";
import TopicProgress from "../models/TopicProgress.js";
import StudyPlan from "../models/StudyPlan.js";
import Question from "../models/Question.js";
import Assessment from "../models/Assessment.js";
import AppError from "../utils/AppError.js";
import validateObjectId from "../utils/validateObjectId.js";
import { paginateQuery } from "../utils/paginateQuery.js";
import { recoveryDates } from "./recovery.js";
import { getAppTimeZone, dateKey, inputDateKey, addCalendarDays, calendarDate } from "../utils/date.js";
import { assessmentTotal, buildLearningStatistics } from "./learningStatistics.js";
const bad = (message, status = 400) => { throw new AppError(message, status) };
const owned = async (Model, user, id) => { validateObjectId(id); const doc = await Model.findOne({ _id: id, user }); if (!doc) bad("We couldn’t find that item.", 404); return doc };
export const profile = async user => AcademicProfile.findOne({ user });
export async function profileDetails(user) {
 const record=await profile(user);
 return record?{...record.toObject(),programmeId:profileProgramme(record)??null}:null;
}
export const saveProfile = async (user, data, onSaved) => {
 const previous=await profile(user);
 const selected=data.subjects??previous?.subjects;
 const programme=profileProgramme({programme:data.programme??previous?.programme});
 if(!programme)bad("Choose a supported programme");
 if(!validSubjectCount(selected))bad(SUBJECT_COUNT_MESSAGE);
 const records=await findStudentSyllabuses({programme,subjects:selected});
 const available = curriculumKey(programme) === DEFAULT_PROGRAMME ? SUBJECTS : records.filter(s=>s.topics.length).map(s=>s.subject);
 if(selected.some(subject=>!available.includes(subject)))bad("Select subjects available for your programme");
 const changedTrack=previous && profileProgramme(previous)!==programme;
 const patch={...data,programme,subjects:selected,
  strengths:coveredProfileTopics(records,data.strengths??(changedTrack?[]:previous?.strengths)??[]),
  weaknesses:coveredProfileTopics(records,data.weaknesses??(changedTrack?[]:previous?.weaknesses)??[])};

 const saved=await AcademicProfile.findOneAndUpdate({user},{$set:patch,$setOnInsert:{firstValidAt:new Date()}},{upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true});
 onSaved?.(previous?'edit':'profile');
 return saved;
};
export const previewSyllabuses = async (data) => {
 if(!profileProgramme(data))bad("Choose a supported programme");
 return coveredScope(await findStudentSyllabuses(data)).records;
};
export const syllabuses = async (user,editor=false) => {
 if(!editor)return (await studentScope(user)).records;
 const records=await Syllabus.find().lean();
 return records.map(s=>({...s,programmeId:programmeKey(s.programme),programmeLabel:programmeLabel(s.programme)}));
};
export const saveSyllabus = async data => {
 const programme=curriculumKey(programmeKey(data.programme));
 if(!programme)bad("Choose a supported programme");
 const existing=await Syllabus.findOne({programme:PROGRAMMES[programme].storedNames,subject:data.subject}).collation({locale:"en",strength:2}).select("_id programme subject").lean();
 const record={...data,programme:existing?.programme??programme,subject:existing?.subject??data.subject};
 return Syllabus.findOneAndUpdate(existing?{_id:existing._id}:{programme,subject:data.subject},{$set:record},{new:true,upsert:!existing,runValidators:true});
};
export const getSyllabus = async (id,user,editor=false) => {
 validateObjectId(id);
 const doc=user&&!editor
  ? (await studentScope(user)).records.find(s=>String(s._id)===String(id))
  : await Syllabus.findById(id);
 if(!doc)bad("Syllabus not found",404);
 return doc;
};
export const updateSyllabus = async (id, data) => { const doc = await getSyllabus(id);
 if ((data.programme && programmeKey(data.programme)!==programmeKey(doc.programme)) ||
     (data.subject && data.subject!==doc.subject)) bad("Create a separate syllabus to change the programme or subject");
 Object.assign(doc, {...data,programme:doc.programme}); return doc.save() };
export const deleteSyllabus = async id => { const doc = await getSyllabus(id); await doc.deleteOne(); return doc };
export const findTopic = async id => { validateObjectId(id, "topic ID"); const syllabus = await Syllabus.findOne({ "topics._id": id }); if (!syllabus) bad("Topic not found", 404); return { syllabus, topic: syllabus.topics.id(id) } };
function visibleProgress(profile, rows) {
 if (profileProgramme(profile) === DEFAULT_PROGRAMME) return rows;
 return rows.map(({lectureCovered, ...row}) => row);
}
export const progress = async user => {
 const scope=await studentScope(user);
 const rows=await TopicProgress.find({user,topic:{$in:[...scope.topics.keys()]}}).lean();
 return visibleProgress(scope.profile,rows);
};
export const setProgress = async (user, id, data) => { const { syllabus } = await findTopic(id); requireTopic(await studentScope(user),id,syllabus.subject); const row=await TopicProgress.findOneAndUpdate({ user, topic: id }, { $set: { understanding: data.understanding, subject: syllabus.subject } }, { new: true, upsert: true, runValidators: true }); return {topic:row.topic,subject:row.subject,understanding:row.understanding} };
export const plans = async (user, options) => {const scope=await studentScope(user);const page=await paginateQuery({model:StudyPlan,filter:{user,...programmeRecords(scope.profile)},options});return {...page,results:page.results.map(p=>scopedPlan(scope,p.toObject()))};};
export const plan = async (user, id, academicProfile) => {
 const record=await owned(StudyPlan,user,id);
 const current=academicProfile??await profile(user);
 if(!current||profileProgramme(record)!==profileProgramme(current))bad("Study plan not found",404);
 return record;
};
export const visiblePlan=async(user,id)=>{
 const scope=await studentScope(user);
 return scopedPlan(scope,(await plan(user,id,scope.profile)).toObject());
};
const checkActivities = async (user,activities) => { const scope=await studentScope(user); for (const a of activities) { requireTopic(scope,a.topic,a.subject); const { syllabus } = await findTopic(a.topic); if (syllabus.subject !== a.subject) bad("Choose a topic from the selected subject.") } return scope; };
export const createPlan = async (user,data) => {
 const {profile:current}=await checkActivities(user,data.activities);
 const programme=profileProgramme(current);
 if(!current||!programme)bad("Create an academic profile first");
 return StudyPlan.create({...data,user,programme});
};
export const updatePlan = async (user, id, data) => { const doc = await plan(user, id); if(data.activities) await checkActivities(user,data.activities); Object.assign(doc, data); await doc.save(); return visiblePlan(user,id) };
export const removePlan = async (user, id) => { const doc = await plan(user, id); await doc.deleteOne() };
export const addActivity = async (user, id, data) => { await checkActivities(user,[data]); const doc = await plan(user, id); doc.activities.push(data); await doc.save(); return doc.activities.at(-1) };
export const changeActivity = async (user,id,activityId,data,onTransition) => {
 validateObjectId(activityId);
 const doc=await plan(user,id);
 const a=doc.activities.id(activityId);
 if(!a)bad("Activity not found",404);
 await checkActivities(user,[{...a.toObject(),...data}]);
 const transitions=[];
 if(data.studyState){
   if(data.status || a.continued || !["scheduled","partial"].includes(a.status))
     bad("Reopen this session before studying.",409);
   if(data.studyState!==a.studyState){
     if(data.studyState==="paused" && a.studyState!=="running")bad("Start this session first.",409);
     transitions.push(data.studyState==="paused"?"paused":a.studyState==="paused"?"resumed":"started");
   }
 }
 if(data.status && data.status!==a.status){
   if(a.status==="completed" || a.status==="skipped")transitions.push("reopened");
   if(data.status!=="scheduled")transitions.push(data.status);
   a.studyState=undefined;
 }
 if(data.date && inputDateKey(data.date)!==inputDateKey(a.date))transitions.push("rescheduled");
 Object.assign(a,data);
 await doc.save();
 onTransition?.(transitions);
 return a;
};
export const removeActivity = async (user, id, activityId) => { validateObjectId(activityId); const doc = await plan(user, id); const a = doc.activities.id(activityId); if (!a) bad("Activity not found", 404); a.deleteOne(); await doc.save() };
export const generatePlan = async (user, { days = 7, startDate }) => { const p = await profile(user); if (!p) bad("Create an academic profile first"); const all = coveredScope(await findStudentSyllabuses(p)).records; const covered = await progress(user); const map = new Map(covered.map(x => [String(x.topic), x])); const topics = all.flatMap(s => s.topics.map(t => ({ subject: s.subject, topic: t, progress: map.get(String(t._id)) }))).filter(x => !x.progress?.lectureCovered || x.progress.understanding < 3); topics.sort((a, b) => Number(p.weaknesses.includes(b.subject) || p.weaknesses.includes(b.topic.name)) - Number(p.weaknesses.includes(a.subject) || p.weaknesses.includes(a.topic.name)) || (a.progress?.understanding ?? 0) - (b.progress?.understanding ?? 0)); const dailyMinutes = Math.floor(p.weeklyHours * 60 / 7); const activities = []; let index = 0; const firstDay = startDate ? inputDateKey(startDate) : dateKey(); for (let d = 0; d < days && index < topics.length; d++) { let remaining = dailyMinutes; while (remaining >= 15 && index < topics.length) { const t = topics[index++]; const duration = Math.min(remaining, Math.max(15, Math.round(t.topic.estimatedHours * 60))); const day = addCalendarDays(firstDay, d); activities.push({ subject: t.subject, topic: t.topic._id, title: `Study ${t.topic.name}`, date: calendarDate(day), estimatedMinutes: duration, priority: p.weaknesses.includes(t.subject) || p.weaknesses.includes(t.topic.name) ? "high" : "medium" }); remaining -= duration } } return createPlan(user, { name: `Personalized ${days}-day plan`, activities }) };
export const questions = async (options,user,editor=false) => paginateQuery({ model: Question, options,filter:editor?{}:{...visibleBank,topic:{$in:[...(await studentScope(user)).topics.keys()]}} });
export const question = async (id,user,editor=false) => { validateObjectId(id); const q = await Question.findOne({_id:id,...(user&&!editor?visibleBank:{})}).select("+correctAnswer +explanation"); if (!q) bad("Question not found", 404); if(user&&!editor)requireTopic(await studentScope(user),q.topic,q.subject); return q };
export const createQuestion = async data => { const { syllabus } = await findTopic(data.topic); if (syllabus.subject !== data.subject) bad("Choose a topic from the selected subject."); return Question.create({...await prepareManual(data),metadata:{origin:"manual"}}) };
async function bankRecord(id) {
  validateObjectId(id);
  const q = await Question.findById(id).select(bankFields + " +history");
  if (!q) bad("Question not found",404);
  return q;
}
export const updateQuestion = async (id, {version,...data}) => {
  const q = await bankRecord(id);
  if(version!==undefined && (q.__v??0)!==version) bad("Question changed. Reopen it before editing.",409);
  const { syllabus } = await findTopic(data.topic || q.topic);
  if (syllabus.subject !== (data.subject || q.subject)) bad("Choose a topic from the selected subject.");
  const { subject, text, options, correctAnswer, difficulty, explanation } = q;
  const edited = await prepareManual({ subject, text, options, correctAnswer, difficulty, explanation, topic:String(q.topic), ...data }, id);
  archive(q);
  if (edited.topic !== String(q.topic)) q.metadata = undefined;
  Object.assign(q, edited);
  q.decision = undefined;
  return q.save();
};
export const deleteQuestion = async (id, actor) => {
  const q = await bankRecord(id);
  if (q.status === "revoked") return;
  archive(q);
  q.status = "revoked";
  q.decision = { actor, at:new Date(), note:"Archived from Content Admin" };
  await q.save();
};
const dayKey = (date = new Date()) => dateKey(date);
// Daily questions are generated for this student; admin question-bank entries are not used.
export { daily, submit, dailyHistoryDetail } from "./dailyAssessmentService.js";
export const results = async (user, options) => {
  // Historical completed assessments belong to the student, not the current profile selection.
  const page = await paginateQuery({ model: Assessment, filter: { user, submittedAt: { $exists: true } }, options, sort:{submittedAt:-1,_id:-1} });
  return {
    ...page,
    results: page.results.map(record => ({
      id: record._id,
      day: record.day,
      programme: programmeLabel(record.programme ?? DEFAULT_PROGRAMME),
      score: record.score,
      total: record.generatedQuestions?.length || record.questionIds?.length || 0,
      submittedAt: record.submittedAt,
      createdAt: record.createdAt,
    })),
  };
};
export const stats = async (user, selectedProfile) => {
 const p=selectedProfile===undefined?await AcademicProfile.findOne({user}).lean():selectedProfile;
 const [prog, ps, assessments] = await Promise.all([
  TopicProgress.find({ user }).lean(), StudyPlan.find({user,...programmeRecords(p)}).lean(),
  Assessment.find({ user, ...programmeRecords(p), submittedAt: { $exists: true } }).sort({ submittedAt: -1 }).limit(10).lean()
 ]);
 const relevant=p?await findStudentSyllabuses(p):[];
 const scope=coveredScope(relevant);
 return {
  ...buildLearningStatistics({relevantSyllabuses:relevant,topicProgress:visibleProgress(p,prog.filter(p=>scope.topics.has(String(p.topic)))),studyPlans:ps.map(p=>scopedPlan(scope,p)),assessments:assessments.filter(a=>scopedAssessment(scope,a))}),
  programme: p ? profileProgramme(p) : null
 };
};
export async function studyReminders(user) {
 const day = dayKey();
 const [record, assessment] = await Promise.all([
  AcademicProfile.findOne({ user }).select("programme").lean(),
  Assessment.exists({ user, day })
 ]);
 const needsProfile = !record || !profileProgramme(record);
 return { needsProfile, dailyUnopened: !needsProfile && !assessment, day, timeZone: getAppTimeZone() };
}

export const dashboard = async user => {
 const today = dayKey();
 const scope=await studentScope(user);
 const [ps, record, progressStats, overview] = await Promise.all([
  StudyPlan.find({user,...programmeRecords(scope.profile)}).sort({createdAt:-1}),
  Assessment.findOne({user,day:today}).select("day programme score submittedAt generatedQuestions questionIds").lean(),
  stats(user,scope.profile),latestOverview(user,scope.profile)
 ]);
 const visible=ps.map(p=>scopedPlan(scope,p.toObject()));
 const assessment = record && dailyForScope(scope,record) ? {
  day: record.day,
  score: record.submittedAt ? record.score : undefined,
  total: assessmentTotal(record),
  submitted: !!record.submittedAt
 } : record ? { blockedUntilTomorrow: true } : null;
 return { currentPlan: visible[0] || null, todaysActivities: visible.flatMap(p => p.activities.filter(a => dayKey(a.date) === today).map(a => ({ ...a, planId: p._id }))), assessment, progress: progressStats, overview:overview?.overview||null };
};
export async function recoverSession(user,id,activityId,remaining,save=false,onSaved){
  validateObjectId(activityId);
  const scope=await studentScope(user);
  const doc=await plan(user,id,scope.profile);
  const activity=doc.activities.id(activityId);
  if(!activity)bad("Activity not found",404);
  requireTopic(scope,activity.topic,activity.subject);
  if(activity.status==="completed" || activity.continued)bad("This session has already been updated. Refresh your plan.",409);
  const partial=activity.status==="partial";
  const minutes=partial ? remaining : activity.estimatedMinutes;
  if(partial && (!minutes || minutes>=activity.estimatedMinutes || minutes+activity.actualMinutes>activity.estimatedMinutes))
    bad("Enter the remaining minutes, allowing for work already done.");
  const dates=recoveryDates(doc,activity,minutes);
  if(!save)return {dates};
  const day=inputDateKey(save);
  if(!dates.includes(day))bad("That day is full or outside your study dates. Choose another day.",409);
  const date=calendarDate(day);
  let continuation;
  if(partial){
    const next=activity.toObject();
    delete next._id;
    activity.estimatedMinutes-=minutes;
    activity.actualMinutes ||= activity.estimatedMinutes;
    activity.continued=true;
    activity.studyState=undefined;
    doc.activities.push({...next,studyState:undefined,date,estimatedMinutes:minutes,status:"scheduled",actualMinutes:0,understanding:0,feedback:""});
    continuation=doc.activities.at(-1)._id;
  }else{
    activity.studyState=undefined;
    activity.date=date;
    activity.status="scheduled";
  }
  doc.activities.sort((a,b)=>a.date-b.date);
  if(doc.preferences?.unusedDates){
    doc.preferences.unusedDates=doc.preferences.unusedDates.filter(d=>d!==day);
    doc.markModified("preferences");
  }
  try{await doc.save();}catch(error){
    if(error.name==="VersionError")bad("Your plan changed. Refresh before trying again.",409);
    throw error;
  }
  onSaved?.(continuation);
  return scopedPlan(scope,doc.toObject());
}
export const reschedule = async (user,id,activityId,date,remaining,onSaved) =>
  recoverSession(user,id,activityId,remaining,date,onSaved);
