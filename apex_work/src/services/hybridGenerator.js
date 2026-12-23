import { Types } from "mongoose";
import AppError from "../utils/AppError.js";
import Question from "../models/Question.js";
import Review from "../models/LearningQuestionReview.js";
import Assessment from "../models/Assessment.js";
import AIPractice from "../models/AIPractice.js";
import Syllabus from "../models/Syllabus.js";
import HybridSet from "../models/HybridSet.js";
import { studentScope } from "./studentScope.js";
import { profileProgramme, programmeRecords } from "./programmePolicy.js";
import { digest, stemKey } from "./bankValidation.js";
import { questionKey } from "./learningData/questionPipeline.js";
import {
  candidate,
  makeScope,
  selectQuestions,
  blueprint,
  generation,
} from "./hybridSelection.js";

export const hybridEnabled = () =>
  process.env.HYBRID_QUESTION_GENERATOR === "true";
export function requireHybrid() {
  if (!hybridEnabled())
    throw new AppError("Question generation is unavailable.", 404);
}

export async function inventory(scope, spec, ids) {
  const topics = spec.topics;
  const matches = await Syllabus.aggregate([
    {
      $match: {
        "topics._id": { $in: topics.map((id) => new Types.ObjectId(id)) },
      },
    },
    { $unwind: "$topics" },
    { $match: { $expr: { $in: [{ $toString: "$topics._id" }, topics] } } },
    { $group: { _id: "$topics._id", n: { $sum: 1 } } },
  ]);
  if (matches.length !== topics.length || matches.some((x) => x.n !== 1))
    throw new AppError("The syllabus changed. Refresh the topics.", 409);
  const rows = await Question.find({
    ...(ids ? { _id: { $in: ids } } : {}),
    topic: { $in: topics },
    status: "approved",
    "decision.confirmed": true,
    "metadata.programme": scope.programme,
  })
    .select(
      "subject topic text options difficulty status __v decision.confirmed +metadata +correctAnswer +explanation +stemKey +paperKey +learningSourceKey",
    )
    .lean();
  const keys = rows.map((q) => q.learningSourceKey).filter(Boolean);
  const linked = keys.length
    ? await Review.find({
        key: { $in: keys },
        status: "approved",
        privacyConfirmed: true,
      })
        .select("key status source privacyConfirmed")
        .lean()
    : [];
  const links = new Map(linked.map((r) => [r.key, r]));
  return rows.map((r) => candidate(r, scope, links)).filter(Boolean);
}

// Read just exposure identifiers and stems, never answers or student performance.
export async function previous(user, profile, topics) {
  const seen = new Set();
  const filter = { user, ...programmeRecords(profile) };
  for (const [model, path] of [
    [Assessment, "generatedQuestions"],
    [AIPractice, "questions"],
  ]) {
    const criteria =
      path === "questions"
        ? { "questions.topicId": { $in: topics } }
        : {
            $or: [
              { "generatedQuestions.topicId": { $in: topics } },
              { "questionIds.0": { $exists: true } },
            ],
          };
    const cursor = model
      .find({ ...filter, $and: [criteria] })
      .select(
        [
          path + ".topicId",
          path + ".text", path+".bankFamily", path+".bankWording", path+".bankId",
          ...(model === Assessment ? ["questionIds"] : ["mode"]),
        ].join(" "),
      )
      .lean()
      .cursor();
    for await (const record of cursor) {
      for (const id of record.questionIds ?? []) seen.add(String(id));
      record[path]?.forEach((q, i) => {
        const topic = String(q.topicId);
        if (!topics.includes(topic)) return;
        for(const key of [q.bankFamily,q.bankWording,q.bankId]) if(key)seen.add(key);
        seen.add(questionKey(record.mode ?? "daily", record._id, i));
        if (typeof q.text === "string")
          seen.add(stemKey({ topic, text: q.text }));
      });
    }
  }
  return seen;
}

export function studentView(set) {
  return {
    ready: true,
    setId: String(set._id),
    format: "mcq",
    purpose: set.spec.purpose,
    report: set.report,
    questions: set.items.map((q, index) => ({
      index,
      topic: q.topic,
      subject: q.subject,
      text: q.text,
      options: q.options,
      version: q.version,
      seconds: q.metadata.seconds,
      origin: q.metadata.origin,
    })),
  };
}

let indexes;
async function ensureIndexes() {
  indexes ??= HybridSet.createIndexes().catch((e) => {
    indexes = undefined;
    throw e;
  });
  await indexes;
}

export async function generateHybrid(
  user,
  input,
  { preview = false, diagnostic = false, priority } = {},
) {
  requireHybrid();
  const { requestId, ...spec } = (preview ? blueprint : generation).parse(
    input,
  );
  const { profile, records } = await studentScope(user);
  const programme = profileProgramme(profile);
  if (!profile || !programme)
    throw new AppError("Complete your academic profile first.", 400);
  const scope = makeScope(records, programme, spec);
  const owner = { user, programme };
  const rows = await inventory(scope, spec);
  if (!preview) await ensureIndexes();
  const history = await previous(user, profile, spec.topics);
  for (let attempt = 0; attempt < 3; attempt++) {
    // Read the sequence boundary first. A later insert will conflict and retry.
    const last = await HybridSet.findOne(owner)
      .sort({ sequence: -1 })
      .select("sequence")
      .lean();
    const sequence = (last?.sequence ?? 0) + 1;
    if (!preview) {
      const saved = await HybridSet.findOne({ ...owner, requestId })
        .select("+items")
        .lean();
      if (saved) {
        if (digest(saved.spec) !== digest(spec))
          throw new AppError(
            "Use a new request ID for different settings.",
            409,
          );
        const current = new Map(rows.map((q) => [q.id, q]));
        if (
          saved.items.some(
            (q) =>
              !current.has(q.id) || digest(current.get(q.id)) !== digest(q),
          )
        )
          throw new AppError(
            "A question changed or was withdrawn. Request a new set.",
            409,
          );
        return studentView(saved);
      }
    }
    const past = await HybridSet.find({
      ...owner,
      sequence: { $lt: sequence },
    })
      .select("exposures")
      .lean()
      .cursor();
    const seen = new Set(history);
    for await (const set of past)
      for (const token of set.exposures) seen.add(token);
    const { report, chosen } = selectQuestions(rows, scope, spec, seen, priority);
    if (preview || report.missing) return { ready: !report.missing, report };
    // Recheck approval and version after history loading and selection.
    const stillApproved = await Question.countDocuments({
      status: "approved",
      "decision.confirmed": true,
      $or: chosen.map((q) => ({ _id: q.id, __v: q.version })),
    });
    if (stillApproved !== chosen.length)
      throw new AppError("The question bank changed. Try again.", 409);
    const exposures = chosen.flatMap((q) => [
      q.family,
      q.stem,
      q.id,
      q.wording,
    ]);
    try {
      const set = await HybridSet.create({
        ...owner,
        requestId,
        sequence,
        spec,
        ...(diagnostic
          ? {
              attempt: {
                topic: spec.topics[0],
                state: "active",
                answers: Array(chosen.length).fill(null),
              },
            }
          : {}),
        items: chosen,
        report,
        exposures,
      });
      return studentView(set);
    } catch (e) {
      if (e.code !== 11000) throw e;
      if (diagnostic && e.keyPattern?.["attempt.topic"])
        throw new AppError("Resume your active test.", 409);
    }
  }
  throw new AppError(
    "Another set was just created. Retry with the same request ID.",
    409,
  );
}
