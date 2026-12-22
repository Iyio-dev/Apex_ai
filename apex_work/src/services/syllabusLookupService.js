import { normalizeSubject, SUBJECTS, validSubjectCount } from "./subjectPolicy.js";
import { DEFAULT_PROGRAMME, PROGRAMMES, profileProgramme, programmeKey } from "./programmePolicy.js";
import Syllabus from "../models/Syllabus.js";

export function matchSyllabuses(records, profile) {
  if (!validSubjectCount(profile?.subjects)) return [];
  const programme = profileProgramme(profile);
  if (!programme) return [];
  const subjects = new Set(profile.subjects.map(normalizeSubject));
  return records.filter(syllabus => programmeKey(syllabus.programme) === programme &&
    subjects.has(normalizeSubject(syllabus.subject)));
}

export async function findStudentSyllabuses(profile) {
  const programme = profileProgramme(profile);
  if (!programme || !validSubjectCount(profile?.subjects)) return [];
  const records = await Syllabus.find({ programme: PROGRAMMES[programme].storedNames }).lean();
  return matchSyllabuses(records, profile);
}

export async function programmeCatalogue() {
  const records = await Syllabus.find({
    programme: PROGRAMMES.jamb_waec.storedNames,
    "topics.0": { $exists: true },
  }).select("subject").lean();
  const sharedSubjects = [...new Map(records.map(({subject}) => [normalizeSubject(subject), subject])).values()].sort();
  return Object.entries(PROGRAMMES).map(([id, policy]) => ({
    id,
    label: policy.label,
    requiresLectureCoverage: policy.requiresLectureCoverage,
    subjects: id === DEFAULT_PROGRAMME ? SUBJECTS : sharedSubjects,
  }));
}

