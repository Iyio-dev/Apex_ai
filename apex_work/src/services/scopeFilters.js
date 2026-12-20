import {activityFocus} from "./activityFocus.js";
import {DEFAULT_PROGRAMME, profileProgramme} from "./programmePolicy.js";

export const inScope=(scope,a)=>scope.topics.get(String(a.topicId??a.topic))===a.subject && scope.topics.has(String(a.topicId??a.topic));
export const scopedPlan=(scope,p)=>({...p,preferences:p.preferences?{...p.preferences,focusSubjects:(p.preferences.focusSubjects||[]).filter(s=>[...scope.topics.values()].includes(s)),focusTopicIds:(p.preferences.focusTopicIds||[]).filter(id=>scope.topics.has(String(id)))}:p.preferences,activities:activityFocus((p.activities||[]).filter(a=>inScope(scope,a)),scope.records||[])});
export const scopedAssessment=(scope,a)=>!!a.generatedQuestions?.length && a.generatedQuestions.every(q=>inScope(scope,q));

export function dailyForScope(scope, record) {
  const programme = profileProgramme(scope.profile);
  if (!scope.profile || programme !== profileProgramme(record)) return false;
  return scopedAssessment(scope, record) ||
    (programme === DEFAULT_PROGRAMME && Boolean(record.submittedAt) && !record.generatedQuestions?.length);
}
