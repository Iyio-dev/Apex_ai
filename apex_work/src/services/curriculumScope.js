import { PROGRAMMES, programmeKey } from "./programmePolicy.js";

export function eligibleTopic(syllabus, topic) {
  const programme = PROGRAMMES[programmeKey(syllabus.programme)];
  return programme?.requiresLectureCoverage === false || topic.lectureCovered === true;
}

export function coveredScope(records = []) {
  const eligible = records.map(s => ({ ...s, programmeId: programmeKey(s.programme), topics: (s.topics || []).filter(t => eligibleTopic(s, t)) }));
  return { records: eligible, topics: new Map(eligible.flatMap(s => s.topics.map(t => [String(t._id), s.subject]))) };
}

export function coveredProfileTopics(records, values = []) {
  const allowed = new Set(coveredScope(records).records.flatMap(s => s.topics.map(t => t.name)));
  return values.filter(value => allowed.has(value));
}
