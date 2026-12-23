import StudyPlan from "../../models/StudyPlan.js";
import {dateKey} from "../../utils/date.js";
import {enabled as diagnosticsEnabled} from "../topicDiagnostics.js";
import Assessment from "../../models/Assessment.js";
import AIPractice from "../../models/AIPractice.js";
import HybridSet from "../../models/HybridSet.js";
import { studentScope, requireTopic } from "../studentScope.js";
import { profileProgramme, programmeRecords } from "../programmePolicy.js";
import { inventory } from "../hybridGenerator.js";
import { makeScope } from "../hybridSelection.js";
import { digest, stemKey, id } from "../bankValidation.js";
import { questionKey } from "./questionPipeline.js";
import AppError from "../../utils/AppError.js";

export const evidenceEnabled = () => process.env.SHARED_LEARNING_EVIDENCE === "true";
const day = 86400000;
const accuracy = rows => {
  const correct = rows.filter(r => r.correct).length;
  return {correct, answered:rows.length, accuracy:rows.length ? Math.round(100*correct/rows.length) : null};
};
function group(rows, key) {
  const groups = new Map();
  for (const r of rows) {
    const label = r[key];
    if (!label) continue;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(r);
  }
  return [...groups].map(([name,items])=>({name,...accuracy(items)}));
}

// A replay and a fresh request share one reducer. Never persist derived scores.
export function summarizeTopic(topic, events, now = Date.now()) {
  const seen = new Set(), occurrences = new Set(), rows = [];
  const attempts = new Map();
  for (const event of [...events].sort((a,b)=>a.at-b.at || a.key.localeCompare(b.key))) {
    if (occurrences.has(event.key)) continue;
    occurrences.add(event.key);
    const repeated = event.tokens.some(t=>seen.has(t));
    for (const token of event.tokens) seen.add(token);
    const r = {...event,repeated};
    rows.push(r);
    if (!attempts.has(r.attempt)) attempts.set(r.attempt,[]);
    attempts.get(r.attempt).push(r);
  }
  const independent = rows.filter(r=>!r.repeated && !r.assisted && r.verified);
  const history = [...attempts.values()].map(items=>({
    at:items[0].at, source:items[0].source, ...accuracy(items),
    repeated:items.filter(r=>r.repeated).length, assisted:items.filter(r=>r.assisted).length
  }));
  const dates = new Set(independent.map(r=>new Date(r.at).toISOString().slice(0,10)));
  const gaps = topic.targets.filter(g=>!independent.some(r=>
    (!g.subtopic || r.subtopic===g.subtopic) && (!g.objective || r.objective===g.objective)));
  const mapped = topic.targets.length>0 && topic.targets.every(t=>t.objective);
  const coverage = {total:mapped?topic.targets.length:null,
    tested:mapped?topic.targets.length-gaps.length:null, gaps:gaps.map(g=>g.objective||topic.names.get(g.subtopic)||"Unmapped objective")};
  const paired=new Set();
  const first = new Map(), delayed = [], baseline = [], followup = [];
  for (const r of independent) {
    const key = JSON.stringify([r.subtopic,r.objective,r.bloom,r.difficulty]);
    if (!first.has(key)) first.set(key,r);
    else if (r.at-first.get(key).at>=3*day) {
      delayed.push(r);
      if(r.at>now-30*day && !paired.has(key)){
        baseline.push(first.get(key));
        followup.push(r);
        paired.add(key);
      }
    }
  }
  const recent = independent.filter(r=>now-r.at<=30*day);
  const confidence = independent.length<5 ? "insufficient" :
    !recent.length ? "stale" : dates.size>=2 && recent.length>=5 && mapped && !gaps.length && delayed.length>=3 ? "strong" : "limited";
  const observed = accuracy(independent);
  const mastery = !rows.length ? "not_tested" : confidence==="insufficient" ? "insufficient_evidence" :
    confidence==="stale" ? "recheck" : observed.accuracy<60 ? "needs_practice" :
    confidence==="strong" && observed.accuracy>=80 && accuracy(delayed).accuracy>=80 ? "demonstrated" : "developing";
  const objective = group(independent,"objective").sort((a,b)=>a.accuracy-b.accuracy);
  const weak = objective.find(o=>o.answered>=3 && o.accuracy<60);
  const next = weak ? {action:"revise",objective:weak.name} :
    gaps.length ? {action:"test_untested",objective:coverage.gaps[0]} :
    confidence==="insufficient" ? {action:"collect_evidence"} : {action:"delayed_check"};
  return {topicId:topic.id,subject:topic.subject,name:topic.name,mastery,confidence,coverage,next,
    ...accuracy(rows), independent:observed, recent:accuracy(recent), retention:accuracy(delayed),
    comparableChecks:baseline.length>=3?{initial:accuracy(baseline),later:accuracy(followup)}:undefined,
    dueSkills:[...new Map(independent.map(r=>[JSON.stringify([r.subtopic,r.objective,r.bloom,r.difficulty]),r])).values()]
      .filter(r=>now-r.at >= (mastery==="demonstrated"?14:3)*day)
      .map(({subtopic,objective,bloom,difficulty})=>({subtopic,objective,bloom,difficulty})),
    reviewDue:independent.length>0 && now-independent.at(-1).at >= (mastery==="demonstrated"?14:3)*day,
    independentDays:dates.size, lastIndependentAt:independent.at(-1)?.at??null,
    repeated:rows.filter(r=>r.repeated).length, assisted:rows.filter(r=>r.assisted).length,
    unverified:rows.filter(r=>!r.verified).length,
    attempts:history.length,latest:history.at(-1)??null,history:history.slice(-20).reverse(),
    bySource:group(rows,"source"),byObjective:objective,bySubtopic:group(independent,"subtopicName"),
    byBloom:group(independent,"bloom"),byDifficulty:group(independent,"difficulty"),
    untestedSkills:["remember","understand","apply","analyse","evaluate","create"].filter(x=>!independent.some(r=>r.bloom===x))};
}

export async function sharedEvidence(user, topicId) {
  if (!evidenceEnabled()) throw new AppError("Learning evidence is unavailable.",404);
  const {profile,records,topics}=await studentScope(user);
  if (!profile) throw new AppError("Complete your academic profile first.",400);
  if (topicId!==undefined) requireTopic({topics},id.parse(topicId));
  const programme=profileProgramme(profile), buckets=new Map();
  for (const s of records) for (const t of s.topics) {
    const key=String(t._id);
    if (topicId && key!==topicId) continue;
    const scope=makeScope(records,programme,{topics:[key]});
    buckets.set(key,{id:key,name:t.name,subject:s.subject,targets:scope.targets,
      names:new Map(t.subtopics.map(sub=>[String(sub._id),sub.name])),rows:[]});
  }
  const filter={user,...programmeRecords(profile),submittedAt:{$type:"date"}};
  const sets=await HybridSet.find({user,programme,"attempt.state":"submitted",
    "attempt.topic":{$in:[...buckets.keys()]}}).select("spec +items +attempt").lean();
  const bankIds=new Set(sets.flatMap(s=>s.items.map(q=>q.id)));
  const daily=await Assessment.find(filter).select("assisted submittedAt generatedQuestions.bankId generatedQuestions.bankDigest generatedQuestions.topicId generatedQuestions.subject generatedQuestions.text generatedQuestions.options generatedQuestions.correctIndex answers questionIds").lean();
  for(const d of daily) for(const q of d.questionIds||[]) bankIds.add(String(q));
  const practice=await AIPractice.find({...filter,"questions.bankId":{$exists:true}}).select("questions.bankId questions.topicId").lean();
  const linkedTopics=new Set(sets.map(s=>s.attempt.topic));
  for(const record of [...daily,...practice]) for(const q of record.generatedQuestions||record.questions||[]){
    if(q.bankId && buckets.has(String(q.topicId))){
      bankIds.add(q.bankId);
      linkedTopics.add(String(q.topicId));
    }
  }
  const bank=new Map();
  if(bankIds.size){
    const ids=[...linkedTopics].filter(key=>buckets.has(key));
    if(daily.some(d=>d.questionIds?.length))for(const key of buckets.keys())if(!ids.includes(key))ids.push(key);
    for(let i=0;i<ids.length;i+=10){
      const part=ids.slice(i,i+10);
      const scope=makeScope(records,programme,{topics:part});
      const entries=await inventory(scope,{topics:part},[...bankIds]);
      for(const q of entries) bank.set(q.id,q);
    }
  }
  function add(source,record,index,q,correct,at,verified=false) {
    const bucket=buckets.get(q.topic);
    if(!bucket || (q.subject && q.subject!==bucket.subject) || !at || typeof correct!=="boolean")return;
    const m=q.metadata||{};
    const attempt=source+":"+record._id;
    const tokens=[q.family,q.id,q.link,questionKey(source,record._id,index),q.text&&stemKey(q)].filter(Boolean);
    bucket.rows.push({attempt,key:attempt+":"+index,source,at:new Date(at).getTime(),correct,tokens,verified,
      assisted:record.attempt?.assisted===true || record.assisted===true,
      subtopic:m.subtopic,subtopicName:bucket.names.get(m.subtopic),objective:m.objective,bloom:m.bloom,difficulty:q.difficulty});
  }
  for(const set of sets) set.items.forEach((q,i)=>{
    const current=bank.get(q.id), choice=set.attempt.answers[i];
    if(!current || digest(current)!==digest(q) || !Number.isInteger(choice) || !q.options[choice])return;
    add("diagnostic",set,i,q,q.options[choice]===q.correctAnswer,set.attempt.submittedAt,true);
  });
  function embedded(source,record,items){
    items.forEach((q,i)=>{
      const options=q?.options, answer=record.answers?.[i];
      if(!Array.isArray(options)||!Number.isInteger(q.correctIndex)||!options[q.correctIndex])return;
      const selected=source==="daily"?options.findIndex(o=>typeof o==="string"&&o.trim()===answer?.answer?.trim()):answer;
      if(!Number.isInteger(selected)||!options[selected])return;
      if(q.bankId){
        const current=bank.get(q.bankId);
        if(current && current.topic===String(q.topicId) && digest(current)===q.bankDigest)
          add(source,record,i,current,options[selected]===current.correctAnswer,record.submittedAt,true);
        return;
      }
      add(source,record,i,{topic:String(q.topicId),subject:q.subject||record.subject,text:q.text},selected===q.correctIndex,record.submittedAt);
    });
  }
  for(const d of daily){
    if(d.generatedQuestions?.length)embedded("daily",d,d.generatedQuestions);
    else (d.questionIds||[]).forEach((key,i)=>{
      const q=bank.get(String(key)),answer=d.answers?.find(a=>String(a.question)===String(key));
      if(q && answer)add("daily",d,i,q,answer.correct,d.submittedAt);
    });
  }
  for await(const p of AIPractice.find(filter).select("assisted mode subject submittedAt questions.bankId questions.bankDigest questions.topicId questions.subject questions.text questions.options questions.correctIndex answers").lean().cursor()) embedded(p.mode==="revision"?"revision":"objective",p,p.questions||[]);
  const plans=await StudyPlan.find({user,...programmeRecords(profile)}).select("activities.topic activities.subject activities.date activities.actualMinutes").lean();
  const today=dateKey(), start=new Date(Date.parse(today)-6*day).toISOString().slice(0,10);
  let minutes=0;
  for(const plan of plans) for(const a of plan.activities||[]){
    const bucket=buckets.get(String(a.topic));
    if(!bucket || bucket.subject!==a.subject || !a.date || !(a.actualMinutes>0))continue;
    const when=dateKey(a.date);
    if(when>=start && when<=today)minutes+=a.actualMinutes;
  }
  return {programme,minutes,diagnostics:diagnosticsEnabled(),topics:[...buckets.values()].map(t=>summarizeTopic(t,t.rows))};
}
