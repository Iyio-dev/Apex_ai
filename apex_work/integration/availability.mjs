import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../src/models/User.js";
import Syllabus from "../src/models/Syllabus.js";
import AcademicProfile from "../src/models/AcademicProfile.js";
import Question from "../src/models/Question.js";
import Assessment from "../src/models/Assessment.js";
import AIPractice from "../src/models/AIPractice.js";
import HybridSet from "../src/models/HybridSet.js";

test("AI-first assessments with approved bank fallback", async (t) => {
  const originalFetch = globalThis.fetch;
  const providerCalls = [];
  let responseMode = "full";
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    assert.equal(String(url), "https://api.openai.com/v1/chat/completions");
    const input = JSON.parse(JSON.parse(options.body).messages[1].content);
    providerCalls.push(input);
    if (responseMode === "unavailable") return Response.json({ error: {} }, { status: 503 });
    const units = input.coverageUnits || [];
    const questions = Array.from({ length: responseMode === "partial" ? 1 : units.length || 5 }, (_, i) => ({
      topicId: units[i]?.topicId || input.topic?.topicId ||
        input.topics?.[0].topicId || input.syllabusTopics?.[0].topicId,
      text: responseMode === "partial" ? "Sound tone 0?" : `Provider question ${providerCalls.length}-${i}?`,
      options: ["A", "B", "C", "D"],
      correctIndex: 2,
      explanation: "Synthetic explanation",
      objective: units[i]?.id || "Pitch",
    }));
    return Response.json({ choices: [{ message: { content: JSON.stringify({ questions }) } }] });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const { default: app } = await import("../src/app.js");
  const { preview, commit, decide } = await import("../src/services/questionBank.js");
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
    text: "Sound tone " + i + "?",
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
 const practice = async opts => {
   let attempt = await createPractice(user.id, { planId: plan.id, ...opts });
   for (let i = 0; i < 6 && attempt.generationStatus === "generating"; i++) {
     attempt = await continuePractice(user.id, attempt._id);
   }
   assert.equal(attempt.generationStatus, "ready");
   return attempt;
 };
 Object.assign(process.env, {
   AI_APPROVED_PROVIDERS: "openai",
   AI_PROVIDER_ORDER_QUESTIONS: "openai",
   OPENAI_API_KEY: "synthetic-key",
   OPENAI_MODEL: "synthetic-model",
   HYBRID_ASSESSMENTS: "true",
 });
 await t.test("every new assessment queries AI with approved inventory available", async () => {
   const batch = await daily(user.id, "2027-01-01");
   assert.equal(batch.questions.length, 5);
   assert.ok(batch.questions.every(q => q.text.startsWith("Provider question ")));
   const dailyCalls = providerCalls.length;
   assert.equal(dailyCalls, 1);
   assert.deepEqual(await daily(user.id, "2027-01-01"), batch);
   assert.equal(providerCalls.length, dailyCalls);
   for (const opts of [
     { mode: "objective", activityId: plan.activities[0].id },
     { mode: "revision", revisionScope: "plan" },
     { mode: "revision", revisionScope: "history" },
   ]) {
     const before = providerCalls.length;
     const attempt = await practice(opts);
     assert.ok(attempt.questions.length);
     assert.ok(attempt.questions.every(q => q.text.startsWith("Provider question ")));
     assert.ok(providerCalls.length > before);
     const after = providerCalls.length;
     assert.equal(String((await practice(opts))._id), String(attempt._id));
     assert.equal(providerCalls.length, after);
   }
 });
 await t.test("partial AI output is kept and filled without duplicates", async () => {
   responseMode = "partial";
   const before = providerCalls.length;
   const batch = await daily(user.id, "2027-01-02");
   assert.equal(providerCalls.length, before + 1);
   assert.equal(batch.questions[0].text, "Sound tone 0?");
   assert.equal(new Set(batch.questions.map(q => q.text)).size, 5);
   const saved = await Assessment.findOne({ user: user.id, day: batch.day });
   assert.ok(!saved.generatedQuestions[0].bankId);
   assert.ok(saved.generatedQuestions.slice(1).every(q => q.bankId));

   await AIPractice.deleteMany({ user: user.id, mode: "objective" });
   const attempt = await practice({ mode: "objective", activityId: plan.activities[0].id });
   assert.equal(attempt.coverage.covered, attempt.coverage.total);
   const stored = await AIPractice.findById(attempt._id);
   assert.ok(!stored.questions[0].bankId);
   assert.ok(stored.questions.slice(1).every(q => q.bankId));
   assert.equal(new Set(attempt.questions.map(q => q.text)).size, attempt.questions.length);
 });
 await t.test("a configured provider outage falls back to the bank", async () => {
   responseMode = "unavailable";
   const before = providerCalls.length;
   const batch = await daily(user.id, "2027-01-03");
   assert.equal(providerCalls.length, before + 1);
   assert.ok(batch.questions.length);
   const saved = await Assessment.findOne({ user: user.id, day: batch.day });
   assert.ok(saved.generatedQuestions.every(q => q.bankId));
 });
 await Promise.all([Assessment.deleteMany({ user: user.id }), AIPractice.deleteMany({ user: user.id })]);
 process.env.AI_APPROVED_PROVIDERS = "none";
 const providerCallsBeforeDisabled = providerCalls.length;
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
 assert.equal(providerCalls.length, providerCallsBeforeDisabled);
});
