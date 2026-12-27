import Syllabus from "../models/Syllabus.js";
import AppError from "../utils/AppError.js";
import { curriculumKey, PROGRAMMES, programmeKey } from "./programmePolicy.js";
import { normalizeSubject } from "./subjectPolicy.js";

export function validateSyllabusArchive(records, { programme: requiredProgramme } = {}) {
  const invalid = message => { throw new AppError(message, 400, "INVALID_SYLLABUS_ARCHIVE"); };
  if (!Array.isArray(records) || !records.length) invalid("Choose a syllabus archive containing at least one subject.");
  const keys = new Set();
  let topicCount = 0;
  for (const record of records) {
    if (!record?.programme || !record?.subject || !Array.isArray(record.topics) || !record.topics.length) {
      invalid("Each record requires a programme, subject and at least one topic.");
    }
    const programme = curriculumKey(programmeKey(record.programme));
    if (!programme) invalid(`Unsupported programme '${record.programme}'.`);
    if (requiredProgramme && programme !== requiredProgramme) invalid("Upload an archive containing only JAMB / WAEC subjects.");
    const key = `${programme}|${normalizeSubject(record.subject)}`;
    if (keys.has(key)) invalid(`Duplicate subject: ${record.subject}.`);
    keys.add(key);
    const names = new Set();
    for (const topic of record.topics) {
      if (!normalizeSubject(topic?.name) || !Array.isArray(topic?.subtopics) || !topic.subtopics.length ||
          !Array.isArray(topic.objectives) || !topic.objectives.length) {
        invalid(`Every topic in ${record.subject} needs a name, subtopics and objectives.`);
      }
      const name = normalizeSubject(topic.name);
      if (names.has(name)) invalid(`Duplicate topic '${topic.name}' in ${record.subject}.`);
      names.add(name);
      const subtopicNames = new Set();
      for (const subtopic of topic.subtopics) {
        const normalized = normalizeSubject(subtopic?.name);
        if (!normalized || subtopicNames.has(normalized)) invalid(`Use distinct subtopic names in '${topic.name}'.`);
        subtopicNames.add(normalized);
      }
      if (topic.objectives.some(value => typeof value !== "string" || !value.trim() || value.trim().length > 240)) {
        invalid(`An objective in '${topic.name}' is empty or exceeds 240 characters.`);
      }
      topicCount++;
    }
  }
  return { subjectCount: records.length, topicCount };
}

export async function mergeSyllabusArchive(records, { replace = false, session } = {}) {
  const subjects = [];
  for (const record of records) {
    const programme = curriculumKey(programmeKey(record.programme));
    const matches = await Syllabus.find({ programme: PROGRAMMES[programme].storedNames, subject: record.subject })
      .collation({ locale: "en", strength: 2 }).session(session ?? null).lean();
    const existing = matches.find(row => row.programme === record.programme && row.subject === record.subject)
      ?? (matches.length === 1 ? matches[0] : null);
    if (matches.length > 1 && (session || !existing)) {
      throw new AppError(`Multiple syllabuses match ${record.subject}. Resolve the duplicate records before importing.`, 409);
    }
    const identity = existing
      ? { programme: existing.programme, subject: existing.subject }
      : { programme, subject: record.subject };
    const oldTopics = new Map((existing?.topics ?? []).map(topic => [normalizeSubject(topic.name), topic]));
    const topics = record.topics.map(({ _id, subtopics, ...topic }) => {
      const previous = oldTopics.get(normalizeSubject(topic.name));
      const oldSubtopics = new Map((previous?.subtopics ?? []).map(item => [normalizeSubject(item.name), item]));
      const mergedSubtopics = subtopics.map(({ _id, ...item }) => {
        const old = oldSubtopics.get(normalizeSubject(item.name));
        return old ? { ...(session ? old : undefined), ...item, _id: old._id } : item;
      });
      if (session && previous) {
        const importedNames = new Set(mergedSubtopics.map(item => normalizeSubject(item.name)));
        mergedSubtopics.push(...(previous.subtopics ?? []).filter(item => !importedNames.has(normalizeSubject(item.name))));
      }
      return {
        ...(session ? previous : undefined),
        ...topic,
        ...(previous ? {
          _id: previous._id,
          lectureCovered: previous.lectureCovered ?? false,
          predictedNext: previous.predictedNext ?? false,
        } : {}),
        subtopics: mergedSubtopics,
      };
    });
    if (!replace && existing) {
      const imported = new Set(topics.map(topic => normalizeSubject(topic.name)));
      topics.push(...existing.topics.filter(topic => !imported.has(normalizeSubject(topic.name))));
    }
    await Syllabus.findOneAndUpdate(
      existing ? { _id: existing._id } : identity,
      { $set: { ...record, ...identity, topics } },
      { upsert: !existing, runValidators: true, setDefaultsOnInsert: true, session },
    );
    subjects.push({ subject: identity.subject, topicCount: record.topics.length });
  }
  return subjects;
}

export async function importSharedSyllabus(records) {
  const summary = validateSyllabusArchive(records, { programme: "jamb_waec" });
  await Syllabus.init();
  try {
    const subjects = await Syllabus.db.transaction(session => mergeSyllabusArchive(records, { session }));
    return { ...summary, subjects };
  } catch (error) {
    if (error.code === 11000) throw new AppError("A syllabus changed during import. Try uploading the same archive again.", 409);
    throw error;
  }
}
