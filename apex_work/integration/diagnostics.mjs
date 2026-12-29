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

test("topic tests with isolated approved questions", async (t) => {
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  process.env.HYBRID_QUESTION_GENERATOR = "true";
  delete process.env.TOPIC_DIAGNOSTICS;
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
  const rows = [
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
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

  const call = async (
    path = "",
    method = "GET",
    body,
    status = 200,
    auth = token,
  ) => {
    const response = await fetch(
      "http://127.0.0.1:" +
        server.address().port +
        "/api/v1/academic/diagnostics" +
        path,
      {
        method,
        headers: {
          Authorization: "Bearer " + auth,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );
    const result = await response.json();
    assert.equal(response.status, status, JSON.stringify(result));
    assert.match(response.headers.get("cache-control"), /no-store/);
    return result.data;
  };
  const route = "/" + topic;
  const data = { requestId: randomUUID(), count: 3 };
  const start = (payload = data, status = 200) =>
    call(route, "POST", payload, status);
  const unresolved = await mongoose.connection
    .collection("topicprogresses")
    .insertOne({
      user: user._id,
      topic: new mongoose.Types.ObjectId(),
      understanding: 3,
    });
  const snapshot = () =>
    mongoose.connection
      .collection("topicprogresses")
      .findOne({ _id: unresolved.insertedId });
  const before = await snapshot();
  assert.equal((await call()).enabled, false);
  await start(data, 404);
  process.env.TOPIC_DIAGNOSTICS = "true";
  assert.equal((await call()).enabled, true);
  assert.equal((await start()).ready, false);
  assert.equal(await HybridSet.countDocuments(), 0);
  await call("/" + syl.topics[1].id, "GET", undefined, 403);
  const actor = new mongoose.Types.ObjectId();
  const pending = await Question.find({ status: "pending" });
  await decide(
    {
      items: pending.map((q) => ({ id: q.id, version: 0 })),
      action: "approve",
      confirmed: true,
    },
    actor,
  );
  assert.equal((await call(route)).report.selectable, 11);
  const first = await start();
  assert.equal(first.questions.length, 3);
  assert.deepEqual(await start(), first);
  await start({ ...data, requestId: randomUUID() }, 409);
  const path = route + "/" + first.setId;
  const other = await User.create({
    name: "Other",
    email: "other@example.invalid",
    password: "syntheticPasswordHash",
    role: "student",
  });
  await AcademicProfile.create({
    user: other._id,
    subjects: ["Physics", "Chemistry", "Mathematics"],
  });
  await call(
    path,
    "GET",
    undefined,
    404,
    jwt.sign({ id: other.id, version: 0 }, process.env.JWT_SECRET),
  );
  await call(path, "PUT", { revision: 0, answers: [1, 2, 4] }, 400);
  await call(path, "PUT", { revision: 0, answers: [1] }, 400);
  const draft = { answers: [2, null, null], revision: 0 };
  const save = (body) => call(path, "PUT", body);
  assert.equal((await save(draft)).revision, 1);
  assert.equal((await save(draft)).revision, 1);
  await call(path, "PUT", { ...draft, answers: [0, 0, 0] }, 409);
  const resumed = await call(path);
  assert.deepEqual(resumed.answers, draft.answers);
  assert.doesNotMatch(
    JSON.stringify(resumed),
    /correctAnswer|explanation|Private|learningSourceKey|score/,
  );
  assert.equal((await call(route)).active.answered, 1);
  await call(path + "/submit", "POST", { revision: 1 }, 400);
  await save({ answers: [2, 1, 2], revision: 1 });
  await call(path + "/submit", "POST", { revision: 1 }, 409);
  await call(path + "/submit", "POST", { revision: 2, score: 3 }, 400);
  const submit = () => call(path + "/submit", "POST", { revision: 2 });
  const [result, retry] = await Promise.all([submit(), submit()]);
  assert.deepEqual(result, retry);
  assert.equal(result.score, 2);
  assert.equal(result.breakdown.bloom[0].correct, 2);
  assert.equal(result.review[1].correctAnswer, "C");
  assert.deepEqual(await call(path), result);
  await call(path, "PUT", { revision: 3, answers: [2, 2, 2] }, 409);
  const summary = await call(route);
  assert.equal(summary.history.length, 1);
  assert.equal(summary.active, null);
  const again = await start({ ...data, requestId: randomUUID() });
  const second = route + "/" + again.setId;
  await call(second, "PUT", { answers: [2, 2, 2], revision: 0 });
  const compared = await call(second + "/submit", "POST", { revision: 1 });
  assert.deepEqual(compared.previous, { comparable: true, score: 2, total: 3 });
  assert.equal(compared.score, 3);
  const apiRoot='http://127.0.0.1:'+server.address().port+'/api/v1';
  const admin=await User.create({name:'QA Admin',email:'admin@example.invalid',password:randomUUID(),role:'admin'});
  const key=jwt.sign({id:admin.id,version:0},process.env.JWT_SECRET);
  const report=async(auth=key)=>fetch(apiRoot+'/admin/learning-data/outcomes',{headers:{Authorization:'Bearer '+auth}});
  const opt=enabled=>fetch(apiRoot+'/usage/outcomes',{method:'PUT',body:JSON.stringify({enabled}),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}});
  assert.equal((await report(token)).status,403);
  assert.equal((await (await report()).json()).data.participants,0);
  assert.equal((await opt(true)).status,200);
  const originals=await HybridSet.find({user:user._id,'attempt.state':'submitted'}).select('+attempt +items').sort({sequence:1}).lean();
  const since=new Date(Date.now()-10*86400000);
  const extras=[];
  for(let n=0;n<5;n++){
    const student=await User.create({name:'Student',password:randomUUID(),email:randomUUID()+'@example.invalid',outcomesSince:since});
    extras.push(student._id);
    await AcademicProfile.create({user:student._id,subjects:['Physics','Chemistry','Mathematics']});
    for(const [index,original] of originals.entries()){
      const copy={...original,user:student._id,requestId:randomUUID(),attempt:{...original.attempt,submittedAt:new Date(+since+(index?6:1)*86400000)}};
      delete copy._id;
      await HybridSet.collection.insertOne(copy);
    }
  }
  const outcomes=(await (await report()).json()).data;
  assert.equal(outcomes.matched,5);
  assert.equal(outcomes.scores.before,66.7);
  assert.equal(outcomes.scores.after,100);
  assert.equal(outcomes.topics[0].name,'Sound');
  assert.ok(!JSON.stringify(outcomes).includes('Private explanation'));
  assert.ok(!JSON.stringify(outcomes).includes(String(extras[0])));
  assert.equal((await opt(false)).status,200);
  assert.equal((await (await report()).json()).data.participants,5);
  const fresh = await start({ ...data, requestId: randomUUID() });
  assert(
    !fresh.questions.some((q) =>
      first.questions.some((x) => x.text === q.text),
    ),
  );
  const revoke = async (q) => {
    const row = await Question.findOne({ text: q.text });
    await decide(
      {
        items: [{ id: row.id, version: row.__v }],
        action: "revoke",
        note: "Withdraw for correction",
      },
      actor,
    );
  };
  await revoke(first.questions[0]);
  const afterRevocation=(await (await report()).json()).data;
  assert.equal(afterRevocation.matched,0);
  assert.equal(afterRevocation.scores,null);
  await HybridSet.deleteMany({user:{$in:extras}});
  const historical = await call(path);
  assert.equal(historical.score, 2);
  assert.equal((await call(second)).previous.comparable, false);
  assert.deepEqual(historical.review[0], { index: 0, withdrawn: true });
  await revoke(fresh.questions[0]);
  await call(route + "/" + fresh.setId, "GET", undefined, 409);
  assert.equal((await call(route)).active.invalid, true);
  const replacement = await start({ count: 2, requestId: randomUUID() });
  assert.equal(replacement.state, "active");
  assert.equal(
    await HybridSet.countDocuments({ "attempt.state": "active" }),
    1,
  );
  await AcademicProfile.updateOne(
    { user: user._id },
    { $set: { programme: "jamb_waec" } },
  );
  await call(path, "GET", undefined, 403);
  assert.deepEqual(await snapshot(), before);
  assert.equal(await Assessment.countDocuments(), 0);
  assert.equal(await AIPractice.countDocuments(), 0);
  delete process.env.HYBRID_QUESTION_GENERATOR;
  assert.equal((await call()).enabled, false);
});
