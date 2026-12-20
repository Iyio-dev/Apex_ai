import test from "node:test";
import assert from "node:assert/strict";
import {scheduleSessions,availableSlots} from "../src/services/studyScheduleEngine.js";
import {studyRoutine} from "../src/services/studyRoutine.js";
import {invalidCalculation,planRevisionUnits} from "../src/services/aiPracticeService.js";
import {recoveryDates} from "../src/services/recovery.js";

const start="2026-12-20";
const preferences={days:7,breakDays:[0,2,4,5,6],deadlineDate:"2026-12-25",focusTopicIds:["s","m"],minutesPerDay:45,start};
const candidates=["m","s"].map(id=>({subject:"Chemistry",topic:{_id:id,name:id}}));
test("an incomplete AI reply and fallback both cover the two Chemistry priorities",()=>{
  for(const sessions of [[],[{topicId:"m",minutes:45,day:3}]]){
    const plan=scheduleSessions({sessions,candidates,preferences,start,maxPerDay:45,weeklyMinutes:90});
    assert.deepEqual(plan.map(a=>[a.topic,a.day,a.estimatedMinutes]),[["s",1,45],["m",3,45]]);
  }
});
test("specific dates, weekends and deadline are hard limits",()=>{
  assert.deepEqual(availableSlots(start,{...preferences,studyDates:["2026-12-23"]}),[3]);
  assert.deepEqual(availableSlots(start,{days:7,availability:"Weekends",deadlineDate:"2026-12-26"}),[0]);
});
test("overview includes both days and a readiness threshold",()=>{
  const answers={availableTime:"Monday 21 December and Wednesday 23 December only, 45 minutes each. Tuesday is unavailable.",goal:"Score 70%"};
  const lines=studyRoutine(answers,{start:[{action:"Solve dilution problems"}]});
  assert.equal(lines.length,2);
  assert.match(lines[0],/Monday.*9 min recall, 21 min worked practice, 15 min self-check/);
  assert.match(lines[1],/Wednesday.*7\/10/);
});
test("partial work can only move where it fits before the exam",()=>{
  const activity={date:"2026-12-21",estimatedMinutes:45};
  const plan={preferences,activities:[activity,{date:"2026-12-23",estimatedMinutes:25}]};
  assert.deepEqual(recoveryDates(plan,activity,20,start),["2026-12-23"]);
  assert.deepEqual(recoveryDates(plan,activity,21,start),[]);
});
test("revision only includes in-scope plan topics",()=>{
  const scope={topics:new Map([["s","Chemistry"],["m","Chemistry"]]),records:[{subject:"Chemistry",topics:[{_id:"s",name:"Solutions"},{_id:"m",name:"Mole"}]}]};
  const topics=planRevisionUnits(scope,{activities:["s","s","other"].map(topic=>({topic,subject:"Chemistry"}))});
  assert.deepEqual(topics.map(t=>t.label),["Solutions","Solutions"]);
});
test("reject silent concentration substitutions and conflicting answer keys",()=>{
  const question={text:"Calculate boiling point elevation for 0.3 M KCl.",options:["1","2","3","4"],correctIndex:1,explanation:"Use the given data."};
  assert.ok(invalidCalculation(question));
  assert.equal(invalidCalculation({...question,text:"Calculate boiling point elevation for 0.3 mol/kg KCl."}),false);
  assert.ok(invalidCalculation({...question,text:"Choose the number.",explanation:"Correct answer is A."}));
});

test("each activity gets its own share, including beyond the first four subtopics",()=>{
 const subtopics=["A","B","C","D","E","F"].map(name=>({name}));
 const scope={topics:new Map([["s","Chemistry"]]),records:[{subject:"Chemistry",topics:[{_id:"s",name:"Solutions",subtopics}]}]};
 const sessions=count=>Array.from({length:count},(_,i)=>({_id:i,topic:"s",subject:"Chemistry",date:new Date(2026,11,i+1)}));
 const units=planRevisionUnits(scope,{activities:sessions(3)});
 assert.deepEqual(units.map(u=>u.label),["A, B","C, D","E, F"]);
 const longer=planRevisionUnits(scope,{activities:sessions(7)});
 assert.equal(longer.length,7);
 assert.deepEqual(longer.map(u=>u.label),["A","B","C","D","E","F","A"]);
});
