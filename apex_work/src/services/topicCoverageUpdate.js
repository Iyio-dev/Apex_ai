// Construct one atomic update, containing only coverage flags.
export function buildCoverageUpdate(syllabusId, changes) {
  const ids = changes.map(change => change.topicId.toLowerCase());
  if (!ids.length || new Set(ids).size !== ids.length || changes.some(change => !/^[a-f\d]{24}$/i.test(change.topicId) || typeof change.lectureCovered !== 'boolean')) {
    throw new TypeError('Select distinct valid topics and coverage values.');
  }
  const set = {};
  const arrayFilters = [];
  for (const [identifier, covered] of [['covered', true], ['uncovered', false]]) {
    const group = changes.filter(change => change.lectureCovered === covered).map(change => change.topicId.toLowerCase());
    if (group.length) {
      set[`topics.$[${identifier}].lectureCovered`] = covered;
      arrayFilters.push({ [`${identifier}._id`]: { $in: group } });
    }
  }
  return {
    filter: { _id: syllabusId, 'topics._id': { $all: ids } },
    update: { $set: set },
    options: { arrayFilters, runValidators: true }
  };
}
