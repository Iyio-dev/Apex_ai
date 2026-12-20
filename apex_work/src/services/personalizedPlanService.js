import {sameAcademicSelection,profileProgramme} from "./programmePolicy.js";
import {loadTopicEvidence} from "./learningData/loadEvidence.js";
import {needsPractice,evidencePriority} from "./learningData/topicEvidence.js";
import {studentScope,requireTopic} from "./studentScope.js";
import {coveredProfileTopics,coveredScope} from "./curriculumScope.js";
import {findStudentSyllabuses, syllabusDiagnostics} from "./syllabusLookupService.js";
import AcademicProfile from "../models/AcademicProfile.js";
import TopicProgress from "../models/TopicProgress.js";
import StudyPlan from "../models/StudyPlan.js";
import AppError from "../utils/AppError.js";
import {dateKey,addCalendarDays,calendarDate} from "../utils/date.js";
import {generateAIStudySchedule} from "./aiStudyPlanService.js";
import {availableSlots,scheduleSessions,fallbackSessions} from "./studyScheduleEngine.js";

export async function planningContext(user){
 const profile=await AcademicProfile.findOne({user});
 if(!profile)throw new AppError("Complete your academic profile first",400,"PROFILE_REQUIRED");
 const [progress,records]=await Promise.all([TopicProgress.find({user}),findStudentSyllabuses(profile)]);
 const {records:syllabuses,topics:eligible}=coveredScope(records);
 profile.strengths=coveredProfileTopics(syllabuses,profile.strengths);
 profile.weaknesses=coveredProfileTopics(syllabuses,profile.weaknesses);
 const map=new Map(progress.map(x=>[String(x.topic),x]));
 const evidence=await loadTopicEvidence(user,eligible);
 const topics=syllabuses.flatMap(s=>s.topics.map(t=>({subject:s.subject,topic:t,progress:map.get(String(t._id)),evidence:evidence.get(String(t._id)),weak:profile.weaknesses.includes(s.subject)||profile.weaknesses.includes(t.name)||needsPractice(evidence.get(String(t._id)))})));
 return {profile,topics,summary:{today:dateKey(),syllabusDiagnostics:syllabusDiagnostics(records,profile),programme:profile.programme,subjects:profile.subjects,goal:profile.goal,examDate:profile.examDate,weeklyHours:profile.weeklyHours,strengths:profile.strengths,weaknesses:profile.weaknesses,topics:topics.map(t=>({id:String(t.topic._id),subject:t.subject,name:t.topic.name,understanding:t.progress?.understanding??null,covered:t.topic.lectureCovered??false,predictedNext:t.topic.predictedNext??false,difficulty:t.topic.difficulty,estimatedHours:t.topic.estimatedHours,subtopics:(t.topic.subtopics||[]).map(s=>s.name),objectives:t.topic.objectives||[],practiceEvidence:t.evidence,weak:t.weak}))}};
}

export async function createPersonalizedPlan(user,preferences){
 const {profile,topics}=await planningContext(user);
 if(!topics.length)throw new AppError("No syllabus topics available for your subjects",409,"SYLLABUS_REQUIRED");
 if(preferences.focusSubjects?.some(s=>!profile.subjects.includes(s))||preferences.focusTopicIds?.some(id=>!topics.some(t=>String(t.topic._id)===id)))throw new AppError("Choose topics from your selected subjects",403);
 const candidates=topics.filter(t=>(!preferences.focusSubjects?.length||preferences.focusSubjects.includes(t.subject))&&(!preferences.focusTopicIds?.length||preferences.focusTopicIds.includes(String(t.topic._id)))).sort((a,b)=>Number(b.weak)-Number(a.weak)||evidencePriority(b.evidence)-evidencePriority(a.evidence));
 if(preferences.focusTopicIds?.some(id=>!candidates.some(c=>String(c.topic._id)===id)))throw new AppError("Choose topics within your selected subjects.",400);
 if(!candidates.length)throw new AppError("No matching topics",409,"NO_TOPICS");
 const requestedMinutes=preferences.minutesPerDay;
 const weeklyMinutes=Math.floor(profile.weeklyHours*60);
 const maxPerDay=Math.min(requestedMinutes,weeklyMinutes);
 if(maxPerDay<15)throw new AppError("Your profile has too few weekly study hours for this schedule",400,"INSUFFICIENT_HOURS");
 const start=dateKey();
 const slots=availableSlots(start,preferences);
 if(!slots.length)throw new AppError("Choose an available date before your deadline within the plan horizon.",400,"NO_AVAILABLE_STUDY_TIME");
 const dates=slots.map(day=>addCalendarDays(start,day));
 preferences={...preferences,start,weeklyMinutes,availableDates:dates};
 let ai;
 try {
  ai=await generateAIStudySchedule({profile,topics:candidates,preferences:{...preferences,minutesPerDay:maxPerDay}});
 } catch(error) {
  // Do not prevent studying when the AI provider is unavailable.
  console.warn("AI planner fallback:",error.code||"provider unavailable");
 }
 let activities=ai ? scheduleSessions({sessions:ai.sessions,candidates,preferences,start,maxPerDay,weeklyMinutes}) : [];
 let source="ai";
 if(!activities.length){
  activities=scheduleSessions({sessions:fallbackSessions(candidates,preferences,maxPerDay),candidates,preferences,start,maxPerDay,weeklyMinutes});
  source="rule-based";
 }
 if(!activities.length)throw new AppError("No valid study sessions fit your selected rest days and available hours. Please adjust your preferences.",400,"NO_AVAILABLE_STUDY_TIME");
 const scheduled=new Set(activities.map(a=>String(a.topic)));
 preferences.omittedTopics=preferences.focusTopicIds?.length ? candidates.filter(c=>!scheduled.has(String(c.topic._id))).map(c=>c.topic.name) : [];
 preferences.unusedDates=slots.filter(day=>!activities.some(a=>a.day===day)).map(day=>addCalendarDays(start,day));
 const currentScope=await studentScope(user);
 if(!sameAcademicSelection(profile,currentScope.profile))throw new AppError("Academic profile changed. Generate a new study plan.",409);
 for(const activity of activities)requireTopic(currentScope,activity.topic,activity.subject);
 return StudyPlan.create({user,programme:profileProgramme(profile),name:source==="ai"?ai.title:"Your syllabus study plan",source,preferences,activities:activities.map(({day,...rest})=>({...rest,date:calendarDate(addCalendarDays(start,day))}))});
}
