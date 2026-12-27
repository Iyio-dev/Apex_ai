import { curriculumKey } from "./programmePolicy.js";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { levels, difficulties } from "../models/Question.js";
import { id, item, mismatch, stemKey, paperKey } from "./bankValidation.js";
import AppError from "../utils/AppError.js";

const list = (schema, max) =>
  z
    .array(schema)
    .min(1)
    .max(max)
    .refine(
      (values) => new Set(values).size === values.length,
      "Remove duplicate selections.",
    );
export const blueprint = z
  .object({
    topics: list(id, 10),
    subtopics: list(id, 30).optional(),
    count: z.number().int().min(1).max(50),
    purpose: z.enum([
      "diagnostic",
      "delayed",
      "practice",
      "daily",
      "revision",
      "custom",
    ]),
    source: z
      .enum(["hybrid", "ai_generated", "past_question", "manual", "adapted"])
      .default("hybrid"),
    exam: z.enum(["JUPEB", "JAMB", "WAEC"]).optional(),
    year: z
      .number()
      .int()
      .min(1900)
      .max(new Date().getUTCFullYear())
      .optional(),
    difficulties: list(z.enum(difficulties), difficulties.length).optional(),
    blooms: list(z.enum(levels), levels.length).optional(),
    allowReuse: z.boolean().default(false),
  })
  .strict();
export const generation = blueprint.extend({ requestId: z.string().uuid() });

export function makeScope(records, track, spec) {
  const programme = curriculumKey(track);
  if ((spec.exam || spec.year) && spec.source !== "past_question")
    throw new AppError("Choose past questions to filter by exam or year.", 400);
  if (spec.exam && (spec.exam === "JUPEB") !== (programme === "oau_jupeb"))
    throw new AppError("Choose an exam for your current programme.", 400);
  const topics = new Map(),
    targets = [],
    selected = new Set();
  for (const s of records)
    for (const t of s.topics) {
      const topic = String(t._id);
      if (!spec.topics.includes(topic)) continue;
      if (topics.has(topic))
        throw new AppError("Ambiguous syllabus topic.", 409);
      topics.set(topic, s);
      const assigned = new Set();
      for (const sub of t.subtopics) {
        const subtopic = String(sub._id);
        const objectives = sub.objectives.map((o) => o.trim()).filter(Boolean);
        for (const o of objectives) assigned.add(o);
        if (spec.subtopics && !spec.subtopics.includes(subtopic)) continue;
        selected.add(subtopic);
        for (const objective of new Set(
          objectives.length ? objectives : [null],
        ))
          targets.push({ topic, subtopic, objective });
      }
      if (!spec.subtopics) {
        for (const objective of new Set(
          t.objectives.map((o) => o.trim()).filter(Boolean),
        ))
          if (!assigned.has(objective))
            targets.push({ topic, subtopic: null, objective });
        if (!t.subtopics.length && !t.objectives.length)
          targets.push({ topic, subtopic: null, objective: null });
      }
    }
  if (
    topics.size !== spec.topics.length ||
    (spec.subtopics && selected.size !== spec.subtopics.length)
  )
    throw new AppError(
      "Choose available topics and subtopics from your current subjects.",
      403,
    );
  if (spec.topics.some((t) => !targets.some((g) => g.topic === t)))
    throw new AppError("Select a subtopic for each requested topic.", 400);
  return { topics, targets, programme };
}

// Revalidate even approved documents against today's syllabus and editorial source.
export function candidate(row, scope, links) {
  if (
    row.status !== "approved" ||
    row.decision?.confirmed !== true ||
    !row.metadata
  )
    return;
  const { subject, text, options, correctAnswer, explanation, difficulty } =
    row;
  const parsed = item.safeParse({
    subject,
    text,
    options,
    correctAnswer,
    explanation,
    difficulty,
    topic: String(row.topic),
    metadata: { ...row.metadata, subtopic: String(row.metadata.subtopic) },
  });
  if (!parsed.success || !difficulty || !Number.isInteger(row.__v)) return;
  const q = parsed.data,
    m = q.metadata;
  if (
    m.programme !== scope.programme ||
    mismatch(q, scope.topics.get(q.topic)) ||
    row.stemKey !== stemKey(q) ||
    row.paperKey !== paperKey(m, subject)
  )
    return;
  const topic = scope.topics
    .get(q.topic)
    .topics.find((t) => String(t._id) === q.topic);
  const owners = topic.subtopics.filter((sub) =>
    sub.objectives.some((o) => o.trim() === m.objective),
  );
  if (owners.length && !owners.some((sub) => String(sub._id) === m.subtopic))
    return;
  if (row.learningSourceKey) {
    const link = links.get(row.learningSourceKey);
    if (
      !link ||
      link.status !== "approved" ||
      !link.privacyConfirmed ||
      ![
        "adapted",
        link.source === "manual" ? "manual" : "ai_generated",
      ].includes(m.origin)
    )
      return;
  }
  return {
    ...q,
    id: String(row._id),
    version: row.__v ?? 0,
    stem: row.stemKey,
    wording: stemKey({ ...q, topic: "any" }),
    family: q.topic + ":" + m.family,
    link: row.learningSourceKey,
  };
}

function matches(q, s) {
  const m = q.metadata;
  return (
    (!s.subtopics || s.subtopics.includes(m.subtopic)) &&
    (s.source === "hybrid" || s.source === m.origin) &&
    (!s.exam || m.exam === s.exam) &&
    (!s.year || m.year === s.year) &&
    (!s.blooms || s.blooms.includes(m.bloom)) &&
    (!s.difficulties || s.difficulties.includes(q.difficulty))
  );
}
const covers = (q, g) =>
  q.topic === g.topic &&
  (!g.subtopic || q.metadata.subtopic === g.subtopic) &&
  (!g.objective || q.metadata.objective === g.objective);
const distinct = (rows) => new Set(rows.map((q) => q.family)).size;
const dimensions = (q) => [
  q.topic,
  q.metadata.subtopic,
  q.metadata.objective,
  q.metadata.bloom,
  q.difficulty,
  q.metadata.origin,
];

// Prefer breadth before depth. Rematch an earlier family if its variant is
// the only way to cover a later objective.
function allocate(pool, chosen, count, targets, priority=()=>0) {
  const groups = targets
    .filter((g) => !chosen.some((q) => covers(q, g)))
    .map((g) => ({ g, rows: pool.filter((q) => covers(q, g)) }))
    .filter((x) => x.rows.length);
  for(const group of groups)group.priority=group.rows.reduce((n,q)=>Math.max(n,priority(q)),0);
  const slots = new Map();
  const counts = Array.from({ length: 6 }, () => new Map());
  function adjust(q, delta) {
    dimensions(q).forEach((key, i) =>
      counts[i].set(key, (counts[i].get(key) || 0) + delta),
    );
  }
  chosen.forEach((q) => adjust(q, 1));
  function cost(q) {
    const [topic, sub, obj, bloom, diff, source] = dimensions(q).map(
      (k, i) => counts[i].get(k) || 0,
    );
    return -priority(q)*10000000 + topic * 100000 + sub * 1000 + obj * 100 + bloom + diff + source;
  }
  function assign(group, visited) {
    const ranked = group.rows.slice().sort((a, b) => cost(a) - cost(b));
    for (const occupied of [false, true])
      for (const q of ranked) {
        if (visited.has(q.family) || slots.has(q.family) !== occupied) continue;
        visited.add(q.family);
        const old = slots.get(q.family);
        if (old && !assign(old.group, visited)) continue;
        if (old) adjust(old.q, -1);
        slots.set(q.family, { q, group });
        adjust(q, 1);
        return true;
      }
    return false;
  }
  while (groups.length && chosen.length + slots.size < count) {
    groups.sort(
      (a, b) =>
        b.priority-a.priority ||
        (counts[0].get(a.g.topic) || 0) - (counts[0].get(b.g.topic) || 0) ||
        (counts[1].get(a.g.subtopic) || 0) -
          (counts[1].get(b.g.subtopic) || 0) ||
        a.rows.length - b.rows.length,
    );
    assign(groups.shift(), new Set());
  }
  for (const { q } of slots.values()) chosen.push(q);
  while (chosen.length < count) {
    let best,
      score = Infinity;
    for (const q of pool) {
      if (slots.has(q.family)) continue;
      const rank = cost(q);
      if (rank < score) {
        best = q;
        score = rank;
      }
    }
    if (!best) break;
    slots.set(best.family, { q: best });
    adjust(best, 1);
    chosen.push(best);
  }
}

export function selectQuestions(rows, scope, spec, seen, priority) {
  const exposed = new Set(seen);
  for (const q of rows)
    if (
      seen.has(q.id) ||
      seen.has(q.stem) ||
      seen.has(q.wording) ||
      (q.link && seen.has(q.link))
    )
      exposed.add(q.family);
  // The bank index is topic-scoped. Avoid the same stem twice in a multi-topic set.
  const matching = [],
    stems = new Set();
  for (const q of rows) {
    if (!matches(q, spec)) continue;
    const text = q.wording;
    if (stems.has(text)) continue;
    stems.add(text);
    matching.push(q);
  }
  for (let i = matching.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [matching[i], matching[j]] = [matching[j], matching[i]];
  }
  const fresh = matching.filter((q) => !exposed.has(q.family));
  const repeated = matching.filter((q) => exposed.has(q.family));
  const available = distinct(fresh),
    total = distinct(matching);
  const chosen = [];
  // Leave a fresh family for a delayed check when ordinary practice has spare supply.
  const reserve =
    ["practice", "revision", "custom", "daily"].includes(spec.purpose) &&
    available > 1
      ? 1
      : 0;
  allocate(
    fresh,
    chosen,
    Math.min(spec.count, available - reserve),
    scope.targets,
    priority,
  );
  const freshCount = chosen.length;
  if (spec.allowReuse) allocate(repeated, chosen, spec.count, scope.targets);
  const gaps = scope.targets
    .filter((g) => !chosen.some((q) => covers(q, g)))
    .map((g) => ({
      ...g,
      reason: !rows.some((q) => covers(q, g))
        ? "no_approved_items"
        : !matching.some((q) => covers(q, g))
          ? "filters"
          : !fresh.some((q) => covers(q, g)) && !spec.allowReuse
            ? "seen"
            : "length_or_family_limit",
    }));
  const missing = spec.count - chosen.length;
  const reason = !rows.length
    ? "no_approved_items"
    : !total
      ? "filters"
      : available - reserve < spec.count &&
          !spec.allowReuse &&
          total > available
        ? "seen"
        : reserve && total >= spec.count
          ? "reserved_for_delayed_check"
          : "insufficient_families";
  const report = {
    requested: spec.count,
    matchingFamilies: total,
    bySource: Object.fromEntries(
      [...new Set(matching.map((q) => q.metadata.origin))].map((origin) => [
        origin,
        distinct(matching.filter((q) => q.metadata.origin === origin)),
      ]),
    ),
    freshFamilies: available,
    reserved: reserve,
    selectable: (spec.allowReuse ? total : available) - reserve,
    missing,
    reason: missing ? reason : null,
    canReuse: !spec.allowReuse && missing > 0 && total > available,
    coverage: {
      targets: scope.targets.length,
      gaps,
      complete: !missing && !gaps.length,
      untested: ["create"],
    },
    estimatedSeconds: chosen.reduce((n, q) => n + q.metadata.seconds, 0),
    reused: chosen.length - freshCount,
  };
  return { report, chosen };
}
