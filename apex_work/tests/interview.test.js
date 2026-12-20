import test from "node:test";
import assert from "node:assert/strict";
import {interviewProfile,overviewPrompts,plannerPrompts} from "../client/src/features/interview.js";

const context={
 today:"2026-12-20",
 profile:{programme:"jamb_waec",subjects:["Physics","Biology"],weeklyHours:1,examDate:"2026-12-25"},
 syllabusTopics:[{name:"Cells",subject:"Biology"},{name:"Dynamics",subject:"Physics"}],
 practiceEvidence:[{topic:"Physics: Dynamics",accuracy:50,answered:4,correct:2}],
 plans:[{skipped:1}]
};
test("overview offers three distinct editable answers for every question",()=>{
 const prompts=overviewPrompts(context,{});
 for(const prompt of Object.values(prompts)){
  assert.equal(new Set(prompt.options).size,3);
  assert.ok(prompt.options.every(option=>option.length>=5&&option.length<=200));
 }
 assert.match(prompts.goal.options[0],/Physics.*2026-12-25/);
 assert.match(prompts.goal.options[2],/Dynamics.*2 of 4/);
 assert.match(prompts.biggestObstacle.options[2],/skipped/);
 assert.match(prompts.availableTime.options[0],/30-minute session/);
});
test("typed goals and obstacles update the subject and follow-up",()=>{
 const prompts=overviewPrompts(context,{goal:"Catch up on Biology",biggestObstacle:"I forget details"});
 assert.match(prompts.biggestObstacle.question,/catch up.*Cells/);
 assert.match(prompts.currentHabits.question,/remember/);
 assert.match(prompts.preferredSupport.options[0],/catch-up/);
 const exam=overviewPrompts(context,{goal:"Raise Biology from 50% to 85%"});
 assert.match(exam.preferredSupport.options[0],/85%/);
});
test("empty or limited records do not create a historical score or expired date",()=>{
 const sparse={...context,profile:{...context.profile,examDate:"2020-01-01",weeklyHours:0},practiceEvidence:[{topic:"Biology: Cells",accuracy:0,answered:1,correct:0}]};
 assert.equal(interviewProfile(sparse).deadline,"");
 assert.doesNotMatch(overviewPrompts(sparse,{}).goal.options.join(" "),/questions correctly/);
 assert.doesNotMatch(overviewPrompts(sparse,{}).availableTime.options.join(" "),/minutes/);
 assert.doesNotMatch(JSON.stringify(overviewPrompts({},{})),/undefined|Chemistry|Friday/);
});
test("planner uses only eligible topics and adapts its three note suggestions",()=>{
 const topics=[{name:"Cells",subject:"Biology",id:"1",weak:true},{name:"Algebra",subject:"Mathematics",id:"2"}];
 const profile=interviewProfile({...context.profile,topics});
 assert.equal(profile.topics.length,1);
 const form={academicGoal:"Catch up on missed topics",learningObstacle:[],topicSituation:"",focusSubjects:[],focusTopicIds:["1"],minutesPerDay:30};
 const prompts=plannerPrompts(form,topics);
 assert.match(prompts.notes[0],/Cells/);
 assert.equal(prompts.notes.length,3);
 assert.match(plannerPrompts({...form,academicGoal:"Prepare for a test"},topics).topics,/tested/);
});
