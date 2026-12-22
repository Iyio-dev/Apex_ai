import test from "node:test";
import assert from "node:assert/strict";
import {
  item,
  stemKey,
  review,
  batch,
  metadata,
  paperKey,
} from "../src/services/bankValidation.js";
const topic = "0123456789abcdef01234567";
const m = {
  programme: "oau_jupeb",
  subtopic: topic,
  objective: "Apply a formula",
  bloom: "apply",
  family: "density",
  seconds: 60,
  origin: "manual",
};
const row = {
  topic,
  subject: "Physics",
  text: "What is x?",
  options: ["1", "2", "3", "4"],
  correctAnswer: "3",
  explanation: "Add one.",
  metadata: m,
};
test("bank only accepts closed MCQs with exact keys and strict fields", () => {
  assert.ok(item.safeParse(row).success);
  for (const patch of [
    { options: ["x", "y", "z", " x "] },
    { options: [] },
    { correctAnswer: "A" },
    { text: "  " },
    { explanation: "" },
    { status: "approved" },
    { user: "x" },
    { difficulty: "expert" },
  ])
    assert.ok(!item.safeParse({ ...row, ...patch }).success);
  for (const patch of [
    { origin: "unknown" },
    { origin: "adapted" },
    { bloom: "create" },
    { family: "?!" },
    { seconds: 0 },
    { exam: "JUPEB" },
  ])
    assert.ok(!metadata.safeParse({ ...m, ...patch }).success);
});
test("exam provenance must match a supported track", () => {
  const paper = {
    ...m,
    origin: "past_question",
    exam: "JUPEB",
    year: 2020,
    paper: "Physics 1",
    number: "12",
    reference: "Reviewed source",
  };
  assert.ok(metadata.safeParse(paper).success);
  for (const patch of [
    { programme: "jamb_waec" },
    { year: 3000 },
    { reference: "" },
    { number: undefined },
  ])
    assert.ok(!metadata.safeParse({ ...paper, ...patch }).success);
  assert.equal(paperKey(paper), paperKey({ ...paper, paper: " physics  1 " }));
});
test("stems preserve case and ignore spacing and distractor changes", () => {
  assert.equal(
    stemKey(row),
    stemKey({ ...row, text: "What   is x?", options: [] }),
  );
  assert.notEqual(stemKey(row), stemKey({ ...row, text: "What is X?" }));
});
test("bounded batches and explicit review decisions", () => {
  assert.ok(!batch.safeParse({ rows: Array(51).fill(row) }).success);
  for (const action of ["approve", "reject", "revoke"])
    assert.ok(
      !review.safeParse({ action, items: [{ id: topic, version: 0 }] }).success,
    );
});
