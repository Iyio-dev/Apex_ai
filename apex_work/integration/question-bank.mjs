// Isolated localhost integration suite. Does not read deployment credentials.
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import User from "../src/models/User.js";
import AcademicProfile from "../src/models/AcademicProfile.js";
import Syllabus from "../src/models/Syllabus.js";
import Assessment from "../src/models/Assessment.js";
import AIPractice from "../src/models/AIPractice.js";
import Question from "../src/models/Question.js";
import LearningQuestionReview from "../src/models/LearningQuestionReview.js";
import LearningAIEvent from "../src/models/LearningAIEvent.js";
import LearningAnalysis from "../src/models/LearningAnalysis.js";
import StudyPlan from "../src/models/StudyPlan.js";
import { dateKey } from "../src/utils/date.js";

test("question bank on isolated local MongoDB", async (t) => {
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  delete process.env.GROQ_API_KEY;
  delete process.env.CLOUDFLARE_API_TOKEN;
  const db = "apex_data_qa_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(
    `mongodb://127.0.0.1:${Number(process.env.QA_MONGO_PORT || 27017)}/${db}`,
    { serverSelectionTimeoutMS: 5000 },
  );
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    await new Promise((r) => server.close(r));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await new Promise((r) => server.once("listening", r));
  await Promise.all(
    [
      User,
      AcademicProfile,
      Syllabus,
      Assessment,
      AIPractice,
      Question,
      LearningQuestionReview,
      LearningAIEvent,
      LearningAnalysis,
      StudyPlan,
    ].map((m) => m.init()),
  );
  const root = `http://127.0.0.1:${server.address().port}/api/v1`;
  const [learner, editor, administrator] = await Promise.all(
    ["student", "content_editor", "admin"].map((role) =>
      User.create({
        name: `QA ${role}`,
        email: `${role}@example.invalid`,
        password: "syntheticPasswordHash",
        role,
      }),
    ),
  );
  const token = (actor) =>
    jwt.sign({ id: actor.id, version: 0 }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "10m",
    });
  const call = (actor, path, method = "GET", body) =>
    fetch(root + path, {
      method,
      headers: {
        ...(actor ? { Authorization: `Bearer ${token(actor)}` } : {}),
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const engine = (path, actor = administrator, method = "GET", body) =>
    call(actor, "/admin/learning-data" + path, method, body);
  const payload = async (response, status = 200) => {
    assert.equal(response.status, status, await response.clone().text());
    return (await response.json()).data;
  };
  const syl = await Syllabus.create({
    subject: "Physics",
    programme: "JUPEB",
    topics: [
      {
        name: "Motion",
        lectureCovered: true,
        objectives: ["Calculate speed"],
        subtopics: [{ name: "Speed" }],
      },
    ],
  });
  const topic = syl.topics[0].id,
    subtopic = syl.topics[0].subtopics[0].id;
  await AcademicProfile.create({
    user: learner._id,
    subjects: ["Physics", "Mathematics", "Chemistry"],
    weeklyHours: 10,
  });
  const metadata = {
    subtopic,
    programme: "oau_jupeb",
    origin: "manual",
    bloom: "apply",
    seconds: 60,
    family: "speed",
    objective: "Calculate speed",
  };
  const q = {
    subject: "Physics",
    topic,
    text: "Speed for 10 m in 5 seconds?",
    options: ["1", "2", "3", "4"],
    correctAnswer: "2",
    difficulty: "easy",
    explanation: "Divide distance by time.",
    metadata,
  };
  const rows = [q, { ...q, text: "Speed for 20 m in 10 seconds?" }];
  const post = (path, body) =>
    engine("/bank/" + path, administrator, "POST", body);
  const listing = async () =>
    payload(await call(learner, "/academic/questions"));
  const queue = async () => payload(await engine("/bank?status=pending"));
  const legacy = await Question.create({
    ...q,
    metadata: undefined,
    text: "Original question",
  });
  const unresolved = await mongoose.connection
    .collection("topicprogresses")
    .insertOne({
      topic: new mongoose.Types.ObjectId(),
      user: learner._id,
      understanding: 3,
    });
  const original = await mongoose.connection
    .collection("topicprogresses")
    .findOne({ _id: unresolved.insertedId });
  await t.test("only admins see the queue and import tools", async () => {
    for (const actor of [learner, editor]) {
      assert.equal((await engine("/bank", actor)).status, 403);
      for (const path of ["preview", "import", "review"])
        assert.equal(
          (await engine("/bank/" + path, actor, "POST", { rows })).status,
          403,
        );
    }
    assert.equal((await listing()).pagination.total, 1);
  });
  await t.test(
    "preview detects invalid links, duplicates and legacy stems without writing",
    async () => {
      const p = await payload(
        await post("preview", {
          rows: [
            q,
            q,
            { ...q, text: legacy.text },
            {
              ...q,
              metadata: {
                ...metadata,
                subtopic: new mongoose.Types.ObjectId().toString(),
              },
            },
            { ...q, subject: "Chemistry" },
            { ...q, metadata: { ...metadata, objective: "Wrong" } },
          ],
        }),
      );
      assert.equal(p.valid, 1);
      assert.equal(await Question.countDocuments(), 1);
      assert.equal((await post("import", { rows })).status, 409);
      const { preview } = await payload(await post("preview", { rows }));
      assert.equal((await post("import", { preview, rows: [q] })).status, 409);
      assert.equal(await Question.countDocuments(), 1);
      const res = await Promise.all([
        post("import", { rows, preview }),
        post("import", { rows, preview }),
      ]);
      assert.deepEqual(res.map((x) => x.status).sort(), [201, 409]);
      assert.equal(await Question.countDocuments(), 3);
    },
  );
  const page = await queue(),
    items = page.rows.map((q) => ({ id: q._id, version: q.version }));
  const detail = "/academic/questions/" + items[0].id;
  await t.test(
    "bulk decisions roll back on stale records and preserve student boundaries",
    async () => {
      assert.equal(items.length, 2);
      assert.equal((await listing()).pagination.total, 1);
      assert.equal((await call(learner, detail)).status, 404);
      const body = { action: "approve", confirmed: true, items };
      assert.equal(
        (
          await post("review", {
            ...body,
            items: [items[0], { ...items[1], version: 100 }],
          })
        ).status,
        409,
      );
      assert.equal((await queue()).total, 2);
      await payload(await post("review", body));
      assert.equal((await post("review", body)).status, 409);
      const visible = await listing();
      assert.equal(visible.pagination.total, 3);
      for (const x of visible.results)
        for (const field of [
          "metadata",
          "correctAnswer",
          "decision",
          "history",
          "explanation",
          "stemKey",
        ])
          assert.ok(!(field in x));
      const stats = await payload(
        await engine("/bank/coverage?topic=" + topic),
      );
      assert.equal(stats.distinct, 1);
      assert.equal(stats.totals.approved, 2);
    },
  );
  await t.test(
    "revocation, requeue, rejection and manual edits preserve old versions",
    async () => {
      const change = (action, version) =>
        post("review", {
          action,
          items: [{ ...items[0], version }],
          note: "Check wording",
        });
      await payload(await change("revoke", 1));
      assert.equal((await call(learner, detail)).status, 404);
      await payload(await change("resubmit", 2));
      await payload(await change("reject", 3));
      await payload(
        await call(editor, detail, "PATCH", { text: "Amended wording" }),
      );
      assert.equal(
        (
          await call(editor, detail, "PATCH", {
            version: 0,
            text: "Stale wording",
          })
        ).status,
        409,
      );
      const bank = await Question.findById(items[0].id).select("+history");
      assert.equal(bank.status, "pending");
      assert.equal(bank.history.length, 5);
      assert.equal(bank.history[1].status, "approved");
      assert.equal(
        (await call(editor, detail, "PATCH", { correctAnswer: "bad" })).status,
        400,
      );
      assert.deepEqual(
        await mongoose.connection
          .collection("topicprogresses")
          .findOne({ _id: unresolved.insertedId }),
        original,
      );
    },
  );
  await t.test(
    "legacy classification and manual entries use the same publication rules",
    async () => {
      const list = await payload(await engine("/bank?status=legacy"));
      assert.equal(list.total, 1);
      await payload(
        await post("review", {
          items: [{ id: legacy.id, version: 0, metadata }],
          action: "approve",
          confirmed: true,
        }),
      );
      const history = await payload(
        await engine("/bank/" + legacy.id + "/history"),
      );
      assert.equal(history[0].status, "legacy");
      assert.ok(!("actor" in history[0]));
      assert.equal(
        (await engine("/bank/" + legacy.id + "/history", editor)).status,
        403,
      );
      const { metadata: _, ...manual } = q;
      assert.equal(
        (
          await call(editor, "/academic/questions", "POST", {
            ...manual,
            text: "Original question",
          })
        ).status,
        409,
      );
      const entry = await payload(
        await call(editor, "/academic/questions", "POST", {
          ...manual,
          text: "A fourth question",
        }),
        201,
      );
      assert.equal(
        (await call(learner, "/academic/questions/" + entry._id)).status,
        404,
      );
      await payload(
        await call(editor, "/academic/questions/" + entry._id, "DELETE"),
      );
      assert.equal((await Question.findById(entry._id)).status, "revoked");
    },
  );
  await t.test(
    "scope and exam references are revalidated at commit",
    async () => {
      const exam = {
        ...metadata,
        origin: "past_question",
        reference: "Test fixture",
        year: 2020,
        exam: "JUPEB",
        paper: "Physics 1",
        number: "2",
      };
      const a = { ...q, metadata: exam, text: "Exam test question one" };
      const b = { ...a, text: "Exam test question two" };
      assert.equal(
        (await payload(await post("preview", { rows: [a, b] }))).valid,
        1,
      );
      const { preview } = await payload(await post("preview", { rows: [a] }));
      await Syllabus.updateOne(
        { _id: syl.id },
        { $set: { "topics.0.objectives": ["Other objective"] } },
      );
      assert.equal((await post("import", { rows: [a], preview })).status, 409);
      assert.equal(
        (await payload(await engine("/bank/coverage?topic=" + topic))).distinct,
        0,
      );
    },
  );
});
