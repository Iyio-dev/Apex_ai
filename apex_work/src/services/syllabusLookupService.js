import { normalizeSubject, SUBJECTS, validSubjectCount } from "./subjectPolicy.js";
import { curriculumKey, DEFAULT_PROGRAMME, PROGRAMMES, profileProgramme, programmeKey } from "./programmePolicy.js";
import Syllabus from "../models/Syllabus.js";

export function matchSyllabuses(records, profile) {
  if (!validSubjectCount(profile?.subjects)) return [];
  const programme = profileProgramme(profile);
  if (!programme) return [];
  const subjects = new Set(profile.subjects.map(normalizeSubject));
  const matches = records.filter(syllabus => programmeKey(syllabus.programme) === curriculumKey(programme) &&
    subjects.has(normalizeSubject(syllabus.subject)));
  if (PROGRAMMES[programme].requiresLectureCoverage) return matches;
  return matches.map(record => ({
    ...record,
    programme,
    topics: (record.topics || []).map(({lectureCovered, predictedNext, ...topic}) => topic),
  }));
}

export async function findStudentSyllabuses(profile) {
  const programme = profileProgramme(profile);
  if (!programme || !validSubjectCount(profile?.subjects)) return [];
  const records = await Syllabus.find({ programme: PROGRAMMES[curriculumKey(programme)].storedNames }).lean();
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
    curriculum: curriculumKey(id),
    requiresLectureCoverage: policy.requiresLectureCoverage,
    subjects: curriculumKey(id) === DEFAULT_PROGRAMME ? SUBJECTS : sharedSubjects,
  }));
}

