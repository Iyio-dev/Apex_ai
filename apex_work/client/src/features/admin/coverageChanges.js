// Compare stable topic IDs, not names or course codes.
export function coverageChanges(original, draft) {
  const previous = new Map(original.topics.map(topic => [topic._id, !!topic.lectureCovered]));
  return draft.topics.filter(topic => previous.has(topic._id) && previous.get(topic._id) !== !!topic.lectureCovered)
    .map(topic => ({ topicId: topic._id, lectureCovered: !!topic.lectureCovered }));
}

export function coverageOnly(original, draft) {
  const withoutCoverage = record => ({ ...record, topics: record.topics.map(({lectureCovered, ...topic}) => topic) });
  return JSON.stringify(withoutCoverage(original)) === JSON.stringify(withoutCoverage(draft));
}
