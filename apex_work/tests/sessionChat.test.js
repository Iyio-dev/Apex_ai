import test from "node:test";
import assert from "node:assert/strict";
import AcademicProfile from "../src/models/AcademicProfile.js";
import StudyPlan from "../src/models/StudyPlan.js";
import Syllabus from "../src/models/Syllabus.js";
import Assessment from "../src/models/Assessment.js";
import AIPractice from "../src/models/AIPractice.js";

const planId="a".repeat(24), activityId="b".repeat(24), topic="c".repeat(24);
const turn={question:"What is speed?",explanation:"Distance per unit time.",check:"What is its unit?"};
const request={planId,activityId,question:"Why divide by time?",history:[turn]};

test("session questions stay scoped and send recent context through topic help",async t=>{
  Object.assign(process.env,{SHARED_LEARNING_EVIDENCE:"false",AI_PROVIDER_ORDER:"groq",
    AI_APPROVED_PROVIDERS:"groq",AI_PROVIDER_ORDER_TOPICHELP:"groq",GROQ_API_KEY:"fake"});
  const sent=[];
  t.mock.method(globalThis,"fetch",async (_,opts)=>{
    sent.push(JSON.parse(JSON.parse(opts.body).messages.at(-1).content));
    return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify({
      explanation:"Find how far you travel each second.",check:"What is 6 m in 3 s?"
    })}}]});
  });
  const {sessionRequest,sessionHelp}=await import("../src/services/learningData/guidance.js");
  for(const invalid of [{question:" "},{question:"x".repeat(401)},{history:Array(4).fill(turn)},{user:"other"}]){
    assert.equal(sessionRequest.safeParse({...request,...invalid}).success,false);
  }
  const lean=value=>({lean:async()=>value});
  const subject="Physics",programme="oau_jupeb";
  t.mock.method(AcademicProfile,"findOne",()=>lean({programme,subjects:[subject,"Chemistry","Mathematics"]}));
  t.mock.method(Syllabus,"find",()=>lean([{subject,programme,topics:[{_id:topic,name:"Motion",lectureCovered:true,subtopics:[{name:"Speed"}]}]}]));
  const activity={_id:activityId,subject,topic,title:"Motion basics"};
  t.mock.method(StudyPlan,"findOne",filter=>lean(filter.user==="owner" && filter._id===planId && filter.$or ? {activities:[activity]} : null));
  for(const model of [Assessment,AIPractice]){
    t.mock.method(model,"find",()=>({select(){return this},sort(){return this},limit(){return lean([])}}));
  }
  await assert.rejects(sessionHelp("other",request),{statusCode:404});
  await assert.rejects(sessionHelp("owner",{...request,activityId:topic}),{statusCode:404});
  assert.equal(sent.length,0);
  const result=await sessionHelp("owner",sessionRequest.parse(request));
  assert.match(result.explanation,/second/);
  assert.deepEqual(sent[0].assignedFocus,["Speed"]);
  assert.deepEqual(sent[0].history,[turn]);
  assert.equal(sent[0].question,request.question);
  assert.equal(sent[0].planId,undefined);
});
