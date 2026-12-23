import {revisionPriority} from "./learningData/revisionSchedule.js";
import { z } from "zod";
import HybridSet from "../models/HybridSet.js";
import AppError from "../utils/AppError.js";
import { digest, id } from "./bankValidation.js";
import { studentScope, requireTopic } from "./studentScope.js";
import { profileProgramme } from "./programmePolicy.js";
import {
  generateHybrid,
  hybridEnabled,
  studentView,
  inventory,
} from "./hybridGenerator.js";
import { makeScope } from "./hybridSelection.js";

export const enabled = () =>
  hybridEnabled() && process.env.TOPIC_DIAGNOSTICS === "true";
export const startInput = z
  .object({
    requestId: z.string().uuid(),
    count: z.number().int().min(1).max(18),
  })
  .strict();
export const draftInput = z
  .object({
    revision: z.number().int().nonnegative(),
    answers: z.array(z.number().int().min(0).max(3).nullable()).min(1).max(18),
  })
  .strict();
export const submissionInput = draftInput.pick({ revision: true });

const fields = "user programme sequence spec report createdAt +attempt +items";
const conflict = () =>
  new AppError("This test has changed. Reload to see the latest answers.", 409);

async function context(user, topic) {
  if (!enabled()) throw new AppError("Topic tests are unavailable.", 404);
  id.parse(topic);
  const student = await studentScope(user);
  requireTopic(student, topic);
  const programme = profileProgramme(student.profile);
  const scope = makeScope(student.records, programme, { topics: [topic] });
  const syllabus = scope.topics.get(topic);
  const data = syllabus.topics.find((t) => String(t._id) === topic);
  return {
    user,
    topic,
    scope,
    programme,
    name: data.name,
    subject: syllabus.subject,
    filter: { user, programme, "attempt.topic": topic },
  };
}
async function load(ctx, setId) {
  const set = await HybridSet.findOne({ ...ctx.filter, _id: id.parse(setId) })
    .select(fields)
    .lean();
  if (!set) throw new AppError("Test not found.", 404);
  return set;
}

async function invalidItems(ctx, set) {
  const current = await inventory(
    ctx.scope,
    set.spec,
    set.items.map((q) => q.id),
  );
  const versions = new Map(current.map((q) => [q.id, digest(q)]));
  return set.items.map((q) => versions.get(q.id) !== digest(q));
}

function summary(set) {
  const a = set.attempt;
  return {
    setId: String(set._id),
    state: a.state,
    total: set.spec.count,
    startedAt: set.createdAt,
    answered: a.answers.filter((x) => x !== null).length,
    score: a.score,
    submittedAt: a.submittedAt,
  };
}

export async function overview(user, topic) {
  const ctx = await context(user, topic);
  const active = await HybridSet.findOne({
    ...ctx.filter,
    "attempt.state": "active",
  })
    .select(fields)
    .lean();
  const previous = await HybridSet.find({
    ...ctx.filter,
    "attempt.state": "submitted",
  })
    .select("spec createdAt +attempt")
    .sort({ sequence: -1 })
    .limit(20)
    .lean();
  const size = ctx.scope.targets.length;
  const suggested = Math.min(
    18,
    Math.max(size, size <= 2 ? 6 : size <= 8 ? 10 : 15),
  );
  const { report } = await generateHybrid(
    user,
    { topics: [topic], purpose: "diagnostic", count: suggested },
    { preview: true },
  );
  return {
    name: ctx.name,
    subject: ctx.subject,
    suggested,
    report,
    history: previous.map(summary),
    active: active
      ? {
          ...summary(active),
          invalid: (await invalidItems(ctx, active)).some(Boolean),
        }
      : null,
  };
}

export async function start(user, topic, { requestId, count }) {
  const ctx = await context(user, topic);
  const prior = await HybridSet.findOne({
    user,
    programme: ctx.programme,
    requestId,
  })
    .select("spec +attempt")
    .lean();
  if (prior) {
    if (prior.attempt?.topic !== topic || prior.spec.count !== count)
      throw conflict();
    return read(user, topic, String(prior._id));
  }
  const active = await HybridSet.findOne({
    ...ctx.filter,
    "attempt.state": "active",
  })
    .select(fields)
    .lean();
  if (active) {
    if (!(await invalidItems(ctx, active)).some(Boolean))
      throw new AppError("Resume the existing test first.", 409);
    await HybridSet.updateOne(
      { ...ctx.filter, _id: active._id, "attempt.state": "active" },
      { $set: { "attempt.state": "withdrawn" } },
    );
  }
  let priority;
  if(process.env.SHARED_LEARNING_EVIDENCE==="true"){
    const {sharedEvidence}=await import("./learningData/sharedEvidence.js");
    const [summary]=(await sharedEvidence(user,topic)).topics;
    if(summary?.reviewDue)priority=q=>revisionPriority(q,summary.dueSkills);
  }
  const result = await generateHybrid(
    user,
    { requestId, topics: [topic], purpose: "diagnostic", count },
    { diagnostic: true, priority },
  );
  if (!result.ready) return result;
  return read(user, topic, result.setId);
}

const labels = (ctx) =>
  new Map(
    ctx.scope.topics
      .get(ctx.topic)
      .topics.find((t) => String(t._id) === ctx.topic)
      .subtopics.map((sub) => [String(sub._id), sub.name]),
  );

export function mark(items, answers) {
  return items.map((q, i) => q.options[answers[i]] === q.correctAnswer);
}

export function feedback(set, invalid, names) {
  const answers = set.attempt.answers;
  const correct = mark(set.items, answers);
  const groups = {
    subtopic: new Map(),
    objective: new Map(),
    bloom: new Map(),
    difficulty: new Map(),
  };
  const review = set.items.map((q, index) => {
    if (invalid[index]) return { index, withdrawn: true };
    const { subtopic, objective, bloom } = q.metadata;
    const tags = {
      subtopic: names.get(subtopic) || "Subtopic unavailable",
      objective,
      bloom,
      difficulty: q.difficulty,
    };
    for (const [key, map] of Object.entries(groups)) {
      const name = tags[key];
      const row = map.get(name) || { name, correct: 0, total: 0 };
      row.total++;
      if (correct[index]) row.correct++;
      map.set(name, row);
    }
    return {
      index,
      text: q.text,
      options: q.options,
      answer: q.options[answers[index]],
      correct: correct[index],
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      ...tags,
    };
  });
  return {
    ...summary(set),
    coverage: {
      ...set.report.coverage,
      complete: set.report.coverage.complete && !invalid.some(Boolean),
      untested: [
        "remember",
        "understand",
        "apply",
        "analyse",
        "evaluate",
        "create",
      ].filter((level) => !groups.bloom.has(level)),
      gaps: set.report.coverage.gaps.map((g) => ({
        ...g,
        name: names.get(g.subtopic),
      })),
    },
    review,
    breakdown: Object.fromEntries(
      Object.entries(groups).map(([k, v]) => [k, [...v.values()]]),
    ),
  };
}

// Compare only fresh, current questions with the same mix of objectives,
// cognitive demand and difficulty. Keep both original scores independent.
function mix(set) {
  return digest(
    set.items
      .map(({ metadata: m, difficulty }) =>
        JSON.stringify([m.subtopic, m.objective, m.bloom, difficulty]),
      )
      .sort(),
  );
}
async function comparison(ctx, set, invalid) {
  const prior = await HybridSet.findOne({
    ...ctx.filter,
    "attempt.state": "submitted",
    sequence: { $lt: set.sequence },
  })
    .sort({ sequence: -1 })
    .select(fields)
    .lean();
  if (!prior) return null;
  if (
    invalid.some(Boolean) ||
    mix(prior) !== mix(set) ||
    (await invalidItems(ctx, prior)).some(Boolean)
  )
    return { comparable: false };
  return {
    comparable: true,
    score: prior.attempt.score,
    total: prior.spec.count,
  };
}

async function view(ctx, set) {
  const invalid = await invalidItems(ctx, set);
  if (set.attempt.state === "submitted")
    return {
      ...feedback(set, invalid, labels(ctx)),
      previous: await comparison(ctx, set, invalid),
    };
  if (set.attempt.state !== "active" || invalid.some(Boolean))
    throw new AppError(
      "A question was withdrawn. Return to the topic for a fresh test.",
      409,
    );
  return {
    ...studentView(set),
    ...summary(set),
    revision: set.attempt.revision,
    answers: set.attempt.answers,
  };
}

export async function read(user, topic, setId) {
  const ctx = await context(user, topic);
  return view(ctx, await load(ctx, setId));
}

// A saved revision is the only input to final marking. No score, keys or
// additional answer changes are accepted during submission.
export async function change(
  user,
  topic,
  setId,
  { revision, answers },
  submit,
) {
  const ctx = await context(user, topic);
  const set = await load(ctx, setId);
  const a = set.attempt;
  if (submit && a.state === "submitted") return view(ctx, set);
  if (a.state !== "active" || (await invalidItems(ctx, set)).some(Boolean))
    throw conflict();
  if (!submit && answers.length !== set.items.length)
    throw new AppError("Check the number of answers.", 400);
  if (
    !submit &&
    revision + 1 === a.revision &&
    digest(a.answers) === digest(answers)
  )
    return { revision: a.revision };
  if (revision !== a.revision) throw conflict();
  if (submit && a.answers.some((x) => x === null))
    throw new AppError("Answer every question first.", 400);
  const patch = submit
    ? {
        "attempt.state": "submitted",
        "attempt.score": mark(set.items, a.answers).filter(Boolean).length,
        "attempt.submittedAt": new Date(),
      }
    : { "attempt.answers": answers };
  const saved = await HybridSet.findOneAndUpdate(
    {
      ...ctx.filter,
      _id: set._id,
      "attempt.revision": revision,
      "attempt.state": "active",
    },
    { $set: patch, $inc: { "attempt.revision": 1 } },
    { new: true },
  )
    .select(fields)
    .lean();
  if (saved)
    return submit ? view(ctx, saved) : { revision: saved.attempt.revision };
  if (submit) {
    const latest = await load(ctx, setId);
    if (latest.attempt.state === "submitted") return view(ctx, latest);
  }
  throw conflict();
}
