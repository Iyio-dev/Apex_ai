import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app from "../src/app.js";
import User from "../src/models/User.js";
import Syllabus from "../src/models/Syllabus.js";
import AcademicProfile from "../src/models/AcademicProfile.js";
import Question from "../src/models/Question.js";
import Assessment from "../src/models/Assessment.js";
import AIPractice from "../src/models/AIPractice.js";
import HybridSet from "../src/models/HybridSet.js";
import { preview, commit, decide } from "../src/services/questionBank.js";

test("approved practice with all providers unavailable", async (t) => {
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  delete process.env.HYBRID_QUESTION_GENERATOR;
  await mongoose.connect(
    "mongodb://127.0.0.1:" +
      Number(process.env.QA_MONGO_PORT || 27017) +
      "/hybrid_" +
      randomUUID(),
  );
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    await new Promise((r) => server.close(r));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await new Promise((r) => server.once("listening", r));
  const user = await User.create({
    name: "Test Student",
    email: "student@example.invalid",
    password: "syntheticPasswordHash",
    role: "student",
  });
  const token = jwt.sign({ id: user.id, version: 0 }, process.env.JWT_SECRET, {
    expiresIn: "5m",
  });
  const post = async (path, data, status = 200) => {
    const r = await fetch(
      "http://127.0.0.1:" +
        server.address().port +
        "/api/v1/academic/hybrid/" +
        path,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      },
    );
    const body = await r.json();
    assert.equal(r.status, status, JSON.stringify(body));
    if (status === 200)
      assert.match(r.headers.get("cache-control"), /no-store/);
    return body.data;
  };
  const syl = await Syllabus.create({
    subject: "Physics",
    programme: "JUPEB",
    topics: [
      {
        name: "Sound",
        lectureCovered: true,
        objectives: ["Pitch"],
        subtopics: [{ name: "Frequency", objectives: ["Pitch"] }],
      },
      { name: "Heat", lectureCovered: false },
    ],
  });
  const topic = syl.topics[0].id,
    subtopic = syl.topics[0].subtopics[0].id;
  await AcademicProfile.create({
    user: user._id,
    subjects: ["Physics", "Chemistry", "Mathematics"],
  });
  const spec = { topics: [topic], purpose: "diagnostic", count: 2 };
  const start = (opts = {}, status) =>
    post("sets", { requestId: randomUUID(), ...spec, ...opts }, status);
  await start({}, 404);
  assert.equal(
    (
      await mongoose.connection.db
        .listCollections({ name: HybridSet.collection.name })
        .toArray()
    ).length,
    0,
  );
  process.env.HYBRID_QUESTION_GENERATOR = "true";
  await start({ topics: [syl.topics[1].id] }, 403);
  await start({ programme: "jamb_waec" }, 400);
  const rows = [
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
  ].map((family, i) => ({
    subject: "Physics",
    topic,
    text: "Tone " + i + "?",
    options: ["A", "B", "C", "D"],
    correctAnswer: "C",
    explanation: "Private explanation",
    difficulty: "medium",
    metadata: {
      subtopic,
      programme: "oau_jupeb",
      origin: "ai_generated",
      bloom: "apply",
      seconds: 60,
      family,
      objective: "Pitch",
    },
  }));
  await Question.create({ ...rows[0], text: "Legacy" });
  await commit({ rows, preview: (await preview({ rows })).preview });
  assert.equal((await start()).report.reason, "no_approved_items");
  const pending = await Question.find({ status: "pending" }).sort({ text: 1 });
  const actor = new mongoose.Types.ObjectId();
  await decide(
    {
      items: pending.slice(0, 7).map((q) => ({ id: q.id, version: 0 })),
      action: "approve",
      confirmed: true,
    },
    actor,
  );
 Object.assign(process.env,{SHARED_LEARNING_EVIDENCE:'true',HYBRID_ASSESSMENTS:'false',AI_APPROVED_PROVIDERS:'none'});
 const {daily,submit}=await import('../src/services/dailyAssessmentService.js');
 const {createPractice,continuePractice,submitPractice}=await import('../src/services/aiPracticeService.js');
 const {default:Plan}=await import('../src/models/StudyPlan.js');
 const plan=await Plan.create({user:user.id,name:'Physics',activities:[{subject:'Physics',topic,title:'Sound',estimatedMinutes:30,date:new Date(),status:'completed'}]});
 const original=global.fetch;let calls=0;
 global.fetch=(url,...rest)=>{if(String(url).startsWith('http://127.0.0.1:'))return original(url,...rest);calls++;throw Error('External network blocked')};
 await t.test("daily outage",async()=>{
 const batch=await daily(user.id);
 assert.equal(batch.questions.length,5);
 assert.deepEqual(await daily(user.id),batch);
 const r=await submit(user.id,{answers:batch.questions.map(q=>({question:q._id,answer:'C'}))});
 assert.equal(r.score,5);
 assert.equal((await daily(user.id)).submitted,true);
 });
 await t.test("short set then reuse",async()=>{
   const short=await daily(user.id,"2027-01-05");
   assert.equal(short.questions.length,2);
   await Assessment.deleteOne({user:user.id,submittedAt:{$exists:true}});
   const {dateKey}=await import("../src/utils/date.js");
   await Assessment.updateOne({user:user.id,day:"2027-01-05"},{day:dateKey()});
   const answers=short.questions.map(q=>({question:q._id,answer:"C"}));
   await assert.rejects(submit(user.id,{answers:answers.slice(0,1)}));
   const result=await submit(user.id,{answers});
   assert.equal(result.score,2);
   assert.equal(result.total,2);
   await Assessment.updateOne({user:user.id,day:dateKey()},{day:'2027-01-05'});
   const repeat=await daily(user.id);
   assert.equal(repeat.questions.length,5);
   await submit(user.id,{answers:repeat.questions.map(q=>({question:q._id,answer:"C"}))});
   assert.equal((await daily(user.id,"2027-01-06")).questions.length,5);
 });
 await Assessment.deleteMany({user:user.id});
 for(const mode of ['objective','revision'])await t.test(mode,async()=>{
 await AIPractice.deleteMany({user:user.id});
 const opts={planId:plan.id,activityId:plan.activities[0].id,mode};
 let a=await createPractice(user.id,opts);
 for(let i=0;i<6&&a.generationStatus==='generating';i++)a=await continuePractice(user.id,a._id);
 console.log(mode,a.generationStatus,a.questions.length);
 assert.ok(a.questions.length);
 const b=await createPractice(user.id,opts);
 assert.equal(String(a._id),String(b._id));
 const r=await submitPractice(user.id,a._id,a.questions.map(q=>q.options.indexOf('C')));
 assert.equal(r.score,a.questions.length);
 });
 console.log('External calls',calls); assert.equal(calls,0);
});
