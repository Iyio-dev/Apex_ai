import { test } from "node:test";
import assert from "node:assert/strict";
import {
  candidate,
  makeScope,
  blueprint,
  selectQuestions,
} from "../src/services/hybridSelection.js";
import { stemKey, paperKey } from "../src/services/bankValidation.js";

const topic = "a".repeat(24),
  subtopic = "b".repeat(24),
  other = "c".repeat(24);
const syllabus = {
  subject: "Physics",
  programme: "JUPEB",
  topics: [
    {
      _id: topic,
      objectives: ["First", "Second"],
      subtopics: [{ _id: subtopic, objectives: ["First", "Second"] }],
    },
  ],
};
const plan = (data = {}) =>
  blueprint.parse({
    topics: [topic],
    purpose: "diagnostic",
    count: 2,
    ...data,
  });
const scope = makeScope([syllabus], "oau_jupeb", plan());
function bank(id, meta = {}) {
  const metadata = {
    programme: "oau_jupeb",
    origin: "ai_generated",
    objective: "First",
    subtopic,
    family: "group-" + id,
    bloom: "apply",
    seconds: 45,
    ...meta,
  };
  const row = {
    _id: id,
    __v: 1,
    subject: "Physics",
    topic,
    metadata,
    status: "approved",
    decision: { confirmed: true },
    text: "Question " + id,
    options: ["One", "Two", "Three", "Four"],
    correctAnswer: "One",
    explanation: "Worked solution",
    difficulty: "medium",
  };
  return {
    ...row,
    stemKey: stemKey(row),
    paperKey: paperKey(metadata, row.subject),
  };
}
const q = (id, m) => candidate(bank(id, m), scope, new Map());
const choose = (rows, opts = {}, seen = []) =>
  selectQuestions(rows, scope, plan(opts), new Set(seen));
const exam = {
  origin: "past_question",
  exam: "JUPEB",
  year: 2020,
  paper: "Physics I",
  number: "1",
  reference: "Archive",
};
test("exclude legacy, withdrawn, malformed and mismatched items", () => {
  for (const patch of [
    { status: undefined },
    { status: "pending" },
    { status: "revoked" },
    { status: "rejected" },
    { decision: null },
    { subject: "Chemistry" },
    { correctAnswer: "Missing" },
    { text: "Changed" },
    { metadata: undefined },
    { __v: undefined },
  ])
    assert.equal(
      candidate({ ...bank("a"), ...patch }, scope, new Map()),
      undefined,
    );
  for (const meta of [
    { origin: "unknown" },
    { origin: "past_question" },
    { subtopic: other },
    { programme: "jamb_waec" },
    { objective: "Removed" },
    { ...exam, exam: "JAMB" },
  ])
    assert.equal(q("a", meta), undefined);
});
test("promoted content requires an active, privacy-confirmed matching learning review", () => {
  const row = { ...bank("a"), learningSourceKey: "daily:original:0" };
  const source = {
    status: "approved",
    source: "daily",
    privacyConfirmed: true,
  };
  const check = (r) =>
    candidate(row, scope, new Map([[row.learningSourceKey, r]]));
  assert.ok(check(source));
  for (const patch of [
    { status: "pending" },
    { privacyConfirmed: false },
    { source: "manual" },
  ])
    assert.equal(check({ ...source, ...patch }), undefined);
});
test("topic and exam constraints fail closed", () => {
  for (const data of [
    { topics: [topic, topic] },
    { count: 51 },
    { count: 0 },
    { blooms: ["create"] },
    { source: "live" },
    { allowReuse: "true" },
  ])
    assert.equal(blueprint.safeParse({ ...plan(), ...data }).success, false);
  for (const data of [
    { exam: "JUPEB" },
    { year: 2020 },
    { source: "past_question", exam: "WAEC" },
    { topics: [other] },
    { subtopics: [other] },
  ])
    assert.throws(() => makeScope([syllabus], "oau_jupeb", plan(data)));
  assert.throws(() => makeScope([syllabus, syllabus], "oau_jupeb", plan()));
});
test("shared syllabus never makes WAEC a JAMB paper", () => {
  const s = makeScope(
    [{ ...syllabus, programme: "JAMB / WAEC" }],
    "jamb_waec",
    plan(),
  );
  const rows = ["JAMB", "WAEC"].map((name) =>
    candidate(
      bank(name.toLowerCase(), { ...exam, programme: "jamb_waec", exam: name }),
      s,
      new Map(),
    ),
  );
  const result = selectQuestions(
    rows,
    s,
    plan({ source: "past_question", exam: "JAMB", year: 2020 }),
    new Set(),
  );
  assert.equal(result.report.missing, 1);
  assert.deepEqual(
    result.chosen.map((x) => x.metadata.exam),
    ["JAMB"],
  );
});
test("hard filters never fall back, hybrid balances Bloom, difficulty and origin", () => {
  const rows = [
    q("a"),
    q("b"),
    { ...q("c", { ...exam, bloom: "analyse" }), difficulty: "hard" },
  ];
  assert.equal(
    choose(rows, { year: 2019, source: "past_question" }).report.reason,
    "filters",
  );
  assert.equal(choose(rows, { source: "manual" }).report.selectable, 0);
  assert.equal(
    choose(rows, { difficulties: ["hard"], blooms: ["apply"] }).report
      .selectable,
    0,
  );
  assert.equal(choose(rows, { source: "ai_generated" }).chosen.length, 2);
  assert.ok(choose(rows).chosen.some((x) => x.id === "c"));
});
test("rematch variants to cover objectives without counting a family twice", () => {
  const rows = [
    q("a"),
    q("b", { family: "group-a", objective: "Second" }),
    q("c"),
  ];
  const { chosen, report } = choose(rows);
  assert.deepEqual(chosen.map((q) => q.id).sort(), ["b", "c"]);
  assert.equal(report.coverage.complete, true);
  assert.equal(report.estimatedSeconds, 90);
  assert.equal(choose(rows, { count: 1 }).report.coverage.gaps.length, 1);
  assert.equal(choose(rows, { count: 3 }).report.missing, 1);
});
test("freshness survives filter changes, explicit reuse consumes unseen families first", () => {
  const rows = [q("a"), q("b", { family: "group-a", ...exam }), q("c")];
  const seen = ["a"];
  assert.equal(
    choose(rows, { source: "past_question" }, seen).report.freshFamilies,
    0,
  );
  const { report, chosen } = choose(rows, { allowReuse: true }, seen);
  assert.equal(report.reused, 1);
  assert.equal(chosen[0].id, "c");
  assert.equal(choose(rows, {}, seen).report.canReuse, true);
});
test("practice protects delayed supply and reports gaps, duplicate stems count once", () => {
  const rows = [q("a"), q("b")];
  const { report } = choose(rows, { purpose: "practice" });
  assert.equal(report.reserved, 1);
  assert.equal(report.reason, "reserved_for_delayed_check");
  assert.equal(choose(rows, { purpose: "delayed" }).report.missing, 0);
  assert.equal(
    choose([
      rows[0],
      { ...rows[1], text: rows[0].text, wording: rows[0].wording },
    ]).report.selectable,
    1,
  );
});
test("multi-topic and subtopic coverage is explicit", () => {
  const t = "d".repeat(24),
    opts = plan({ topics: [topic, t] });
  const s = makeScope(
    [
      {
        ...syllabus,
        topics: [
          ...syllabus.topics,
          {
            _id: t,
            objectives: [],
            subtopics: [{ _id: other, objectives: [] }],
          },
        ],
      },
    ],
    "oau_jupeb",
    opts,
  );
  const rows = [
    q("a"),
    q("b", { objective: "Second" }),
    {
      ...q("c", { subtopic: subtopic }),
      topic: t,
      metadata: { ...q("c").metadata, subtopic: other },
    },
  ];
  const { chosen, report } = selectQuestions(rows, s, opts, new Set());
  assert.equal(new Set(chosen.map((q) => q.topic)).size, 2);
  assert.equal(report.coverage.gaps.length, 1);
});
