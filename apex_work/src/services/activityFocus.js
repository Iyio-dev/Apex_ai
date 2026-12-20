// Distribute the complete syllabus in order. Revisit a subtopic only after a full pass.
export function activityFocus(activities, records) {
  const topics = new Map(records.flatMap(record =>
    record.topics.map(topic => [String(topic._id), topic])));
  const groups = new Map();
  const result = activities.map(activity => ({...activity}));
  for (const activity of result) {
    const id = String(activity.topic);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(activity);
  }
  for (const [id, group] of groups) {
    const topic = topics.get(id);
    const names = [...new Set((topic?.subtopics || []).map(s => s.name?.trim()).filter(Boolean))];
    const objectives = (topic?.objectives || []).filter(Boolean);
    const pool = names.length ? names : objectives;
    group.sort((a,b) => a.date && b.date ? new Date(a.date) - new Date(b.date) : 0);
    group.forEach((activity, index) => {
      const start = Math.floor(index * pool.length / group.length);
      const end = Math.floor((index + 1) * pool.length / group.length);
      activity.focusKind = names.length ? "Subtopics" : "Study focus";
      activity.assignedFocus = pool.length >= group.length ? pool.slice(start,end)
        : pool.length ? [pool[index % pool.length]]
        : activity.personalObjectives?.length ? activity.personalObjectives
        : [topic?.name || activity.title];
    });
  }
  return result;
}
