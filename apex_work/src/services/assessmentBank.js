import HybridSet from "../models/HybridSet.js";
import AppError from "../utils/AppError.js";
import { digest } from "./bankValidation.js";
import { hybridEnabled, inventory, previous } from "./hybridGenerator.js";
import { makeScope, selectQuestions } from "./hybridSelection.js";
import { evidenceEnabled, sharedEvidence } from "./learningData/sharedEvidence.js";
import { profileProgramme } from "./programmePolicy.js";

export const bankAssessments = () => process.env.HYBRID_ASSESSMENTS === "true";

export async function ensureApproved(scope, questions) {
  const saved = questions.filter(q => q.bankId);
  if (!saved.length) return;
  const spec = { topics: [...new Set(saved.map(q => String(q.topicId)))] };
  const current = await inventory(makeScope(scope.records, profileProgramme(scope.profile), spec),
    spec, saved.map(q => q.bankId));
  const versions = new Map(current.map(q => [q.id, digest(q)]));
  if (saved.some(q => versions.get(q.bankId) !== q.bankDigest))
    throw new AppError("A question changed or was withdrawn. This test is unavailable.",409);
}

export async function bankQuestions(user, scope, topics, purpose, units, focus = []) {
  if (!hybridEnabled() || !evidenceEnabled())
    throw new AppError("Bank assessments require the question generator and shared evidence.",503);
  const programme = profileProgramme(scope.profile);
  const names = new Map(topics.map(t => [t.topicId,t.topic]));
  const spec = { topics:[...names.keys()], source:"hybrid", purpose, count:1, allowReuse:false };
  const area = makeScope(scope.records,programme,spec);
  const [rows,seen,summary] = await Promise.all([
    inventory(area,spec), previous(user,scope.profile,spec.topics), sharedEvidence(user)
  ]);
  for await (const set of HybridSet.find({user,programme}).select("exposures").lean().cursor())
    for (const key of set.exposures) seen.add(key);
  const evidence = new Map(summary.topics.map(t => [t.topicId,t]));
  const subs = new Map();
  for (const s of scope.records) for (const t of s.topics)
    for (const sub of t.subtopics) subs.set(String(sub._id),sub.name.trim());
  const missed = q => evidence.get(q.topic)?.byObjective.some(o =>
    o.name===q.metadata.objective && o.accuracy<100);
  const due = q => evidence.get(q.topic)?.dueSkills.some(s =>
    s.objective===q.metadata.objective && s.subtopic===q.metadata.subtopic &&
    s.bloom===q.metadata.bloom && s.difficulty===q.difficulty);
  const planned = q => focus.some(a => String(a.topic)===q.topic &&
    (a.assignedFocus.includes(subs.get(q.metadata.subtopic)) ||
     a.assignedFocus.includes(q.metadata.objective)));
  const selected = [], usedTopics = new Set();
  // Expand exposure before filtering by objective so a sibling cannot bypass it.
  for (const q of rows)
    if ([q.id,q.stem,q.wording,q.link].some(k=>k && seen.has(k))) seen.add(q.family);
  function take(pool,unit) {
    const [q] = selectQuestions(pool,area,spec,seen).chosen;
    if (!q) return false;
    seen.add(q.family);
    seen.add(q.wording);
    usedTopics.add(q.topic);
    selected.push({
      bankId:q.id, bankDigest:digest(q), bankFamily:q.family, bankWording:q.wording,
      topicId:q.topic, subject:q.subject, topicName:names.get(q.topic),
      text:q.text, options:q.options, correctIndex:q.options.indexOf(q.correctAnswer),
      explanation:q.explanation, objective:q.metadata.objective, coverageId:unit?.id
    });
    return true;
  }
  if (units) {
    const matches = (q,u) => {
      const sub = subs.get(q.metadata.subtopic);
      if (purpose==="revision") {
        const labels = focus[Number(u.id.slice(1))-1]?.assignedFocus || [];
        return q.topic===u.kind && (labels.includes(sub) || labels.includes(q.metadata.objective) ||
          labels.includes(names.get(q.topic)));
      }
      if (u.kind==="topic") return true;
      if (u.kind==="subtopic") return sub===u.label;
      return q.metadata.objective===u.label &&
        (u.kind!=="subtopic objective" || u.context===sub || u.context.startsWith(sub+": "));
    };
    const groups = units.map(unit=>({unit,pool:rows.filter(q=>matches(q,unit))}));
    for (const {unit,pool} of groups.sort((a,b)=>a.pool.length-b.pool.length))
      take(pool.filter(missed),unit) || take(pool.filter(due),unit) || take(pool,unit);
  } else {
    const weak = q => missed(q) || evidence.get(q.topic)?.mastery==="needs_practice";
    const fresh = q => !evidence.get(q.topic)?.answered;
    const slots = purpose==="daily" ? [weak,weak,due,planned,fresh] : [missed,due,weak];
    for (const match of slots) {
      const pool=rows.filter(match);
      take(pool.filter(q=>!usedTopics.has(q.topic))) || take(pool);
    }
    while (selected.length<5 && (take(rows.filter(q=>!usedTopics.has(q.topic))) || take(rows))) {}
  }
  const required = units?.length ?? 5;
  if (selected.length!==required)
    throw new AppError(`Only ${selected.length} of ${required} fresh approved questions could be matched for this section. Try another topic or check back later.`,409,"BANK_SHORTAGE");
  await ensureApproved(scope,selected);
  return selected;
}
