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

test("hybrid generator, isolated bank and student history", async (t) => {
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
  const unresolved = new mongoose.Types.ObjectId();
  const old = await Assessment.create({
    user: user._id,
    day: "2026-11-01",
    questionIds: [pending[0]._id],
    generatedQuestions: [
      { topicId: topic, text: rows[1].text },
      { topicId: String(unresolved), text: "Historic" },
    ],
  });
  const practice = await AIPractice.create({
    user: user._id,
    plan: new mongoose.Types.ObjectId(),
    mode: "objective",
    questions: [
      {
        topicId: pending[2].topic,
        text: rows[2].text,
        options: rows[2].options,
        correctIndex: 2,
      },
    ],
  });
  const before = await Assessment.findById(old.id).lean();
  const check = await post("preview", spec);
  assert.equal(check.report.freshFamilies, 4);
  assert.equal(check.questions, undefined);
  assert.equal((await start({ count: 5 })).ready, false);
  assert.equal(await HybridSet.countDocuments(), 0);
  const requestId = randomUUID();
  const [first, retry] = await Promise.all([
    start({ requestId }),
    start({ requestId }),
  ]);
  assert.deepEqual(retry, first);
  assert.equal(first.questions.length, 2);
  assert.doesNotMatch(
    JSON.stringify(first),
    /correctAnswer|explanation|Private|stemKey|learningSourceKey/,
  );
  assert.equal(await HybridSet.countDocuments(), 1);
  const snapshot = await HybridSet.findById(first.setId)
    .select("+items")
    .lean();
  assert.equal(snapshot.items[0].correctAnswer, "C");
  await start({ requestId, count: 1 }, 409);
  const results = await Promise.all([start(), start()]);
  const second = results.find((r) => r.ready);
  assert.equal(results.filter((r) => r.ready).length, 1);
  assert.deepEqual(
    [...first.questions, ...second.questions].map((q) => q.text).sort(),
    rows.slice(3, 7).map((q) => q.text),
  );
  assert.equal((await start()).report.reason, "seen");
  assert.equal((await start({ allowReuse: true })).report.reused, 2);
  await decide(
    {
      items: [{ id: snapshot.items[0].id, version: snapshot.items[0].version }],
      action: "revoke",
      note: "Test withdrawal",
    },
    actor,
  );
  await start({ requestId }, 409);
  assert.equal((await post("preview", spec)).report.matchingFamilies, 6);
  assert.deepEqual(await Assessment.findById(old.id).lean(), before);
  assert.deepEqual(
    await AIPractice.findById(practice.id).lean(),
    practice.toObject(),
  );
  delete process.env.HYBRID_QUESTION_GENERATOR;
  await post("preview", spec, 404);
});
