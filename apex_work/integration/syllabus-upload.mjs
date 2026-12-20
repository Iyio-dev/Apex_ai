import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app from "../src/app.js";
import Syllabus from "../src/models/Syllabus.js";
import User from "../src/models/User.js";

const record = (subject, name = "Shared topic", programme = "jamb_waec") => ({
  programme, subject, topics: [{ name, objectives: ["Apply the topic in a worked exercise"], subtopics: [{ name: "First concept" }] }],
});

test("admin upload merges a JAMB / WAEC batch on a local MongoDB replica set", async t => {
  const port = Number(process.env.QA_MONGO_PORT || 27017);
  await mongoose.connect(`mongodb://127.0.0.1:${port}/apex_upload_${randomUUID().replaceAll("-", "")}`, {
    directConnection: true, serverSelectionTimeoutMS: 5000,
  });
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await new Promise(resolve => server.once("listening", resolve));
  await Syllabus.init();
  const [admin, editor, student] = await Promise.all(["admin", "content_editor", "student"].map(role =>
    User.create({ role, name: role, email: role + "@example.invalid", password: "unused-fixture-password" })
  ));
  const request = (user, path, method = "GET", body) => fetch(
    `http://127.0.0.1:${server.address().port}/api/v1/academic${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + jwt.sign({ id: user.id, version: 0 }, process.env.JWT_SECRET, { expiresIn: "10m" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }
  );
  const upload = (user, body) => request(user, "/admin/syllabuses/import", "POST", body);
  const subjects = ["Biology", "Physics", "Mathematics"];
  const archive = subjects.map(subject => record(subject));
  const oau = await Syllabus.create(record("Biology", "OAU topic", "OAU JUPEB"));

  assert.equal((await upload(student, archive)).status, 403);
  assert.equal((await upload(editor, archive)).status, 403);
  assert.equal((await upload(admin, [...archive, record("Mathematics", "Named twice")])).status, 400);
  assert.equal((await upload(admin, [...archive, record("Chemistry", "OAU topic", "oau_jupeb")])).status, 400);
  assert.equal(await Syllabus.countDocuments({ programme: "jamb_waec" }), 0);

  const first = await upload(admin, archive);
  assert.equal(first.status, 201, await first.clone().text());
  assert.equal((await first.json()).data.topicCount, 3);
  const biology = await Syllabus.findOne({ programme: "jamb_waec", subject: "Biology" });
  const originalTopicId = String(biology.topics[0]._id);
  const originalSubtopicId = String(biology.topics[0].subtopics[0]._id);
  biology.topics[0].subtopics.push({ name: "Earlier concept" });
  biology.topics.push({ name: "Earlier topic" });
  await biology.save();
  const again = await upload(admin, archive);
  assert.equal(again.status, 201, await again.clone().text());
  const merged = await Syllabus.findById(biology._id).lean();
  assert.equal(String(merged.topics[0]._id), originalTopicId);
  assert.equal(String(merged.topics[0].subtopics[0]._id), originalSubtopicId);
  assert.deepEqual(merged.topics.map(topic => topic.name), ["Shared topic", "Earlier topic"]);
  assert.deepEqual(merged.topics[0].subtopics.map(subtopic => subtopic.name), ["First concept", "Earlier concept"]);
  assert.equal((await Syllabus.findById(oau._id)).topics[0].name, "OAU topic");

  const catalogue = await (await request(student, "/programmes")).json();
  assert.deepEqual(catalogue.data.find(row => row.id === "jamb_waec").subjects, subjects.toSorted());
  assert.equal((await request(student, "/profile", "PUT", { programme: "jamb_waec", subjects })).status, 200);
  const syllabus = await (await request(student, "/syllabuses")).json();
  assert.equal(syllabus.data.length, 3);
  assert.ok(syllabus.data.every(row => row.programmeId === "jamb_waec"));

  await Syllabus.create(record("Biology", "Existing legacy duplicate", "JAMB / WAEC"));
  const rolledBack = await upload(admin, [record("Commerce"), record("Biology")]);
  assert.equal(rolledBack.status, 409, await rolledBack.clone().text());
  assert.equal(await Syllabus.countDocuments({ subject: "Commerce" }), 0);
});
