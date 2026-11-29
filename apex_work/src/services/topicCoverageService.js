import Syllabus from '../models/Syllabus.js';
import AppError from '../utils/AppError.js';
import validateObjectId from '../utils/validateObjectId.js';
import { buildCoverageUpdate } from './topicCoverageUpdate.js';

export async function updateTopicCoverage(syllabusId, changes) {
  validateObjectId(syllabusId, 'syllabus ID');
  let operation;
  try { operation = buildCoverageUpdate(syllabusId, changes); }
  catch { throw new AppError('Select distinct valid topics and coverage values.', 400); }
  // Atomic: if any requested topic is absent, do not update any of them.
  const result = await Syllabus.updateOne(operation.filter, operation.update, operation.options);
  if (!result.matchedCount) {
    throw new AppError('Syllabus or selected topic not found. Refresh and try again.', 404);
  }
  return { updated: changes.length };
}
