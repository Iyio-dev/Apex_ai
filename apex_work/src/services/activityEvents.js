// Use only server-confirmed results. Do not record request bodies, answers or AI prompts.
const event = (category, title, detail = '') => ({category, title, detail, destination: '/' + category});
const score = result => Number.isFinite(result?.score) && Number.isFinite(result?.total) ? `Score: ${result.score}/${result.total}` : '';
export const categories = ['profile','plans','assessment','progress','analysis'];
export function activityEvent(method, path, result) {
  switch (`${method} ${path}`) {
    case 'PUT /profile': return event('profile','Academic profile saved');
    case 'PUT /progress/:topicId': return event('progress','Topic understanding updated', Number.isFinite(result?.understanding) ? `Understanding: ${result.understanding}/5` : '');
    case 'POST /plans': return event('plans','Study plan created');
    case 'POST /plans/generate': case 'POST /plans/ai-generate': return event('plans','Personalized study plan created', result?.source === 'ai' ? 'AI-assisted plan' : 'Syllabus-based plan');
    case 'PATCH /plans/:id': return event('plans','Study plan updated');
    case 'DELETE /plans/:id': return event('plans','Study plan removed');
    case 'POST /plans/:id/activities': return event('plans','Study session added');
    case 'PATCH /plans/:id/activities/:activityId': return event('plans',result?.status === 'completed' ? 'Study session completed' : 'Study session updated', Number.isFinite(result?.actualMinutes) && result.actualMinutes > 0 ? `${result.actualMinutes} minutes logged` : '');
    case 'DELETE /plans/:id/activities/:activityId': return event('plans','Study session removed');
    case 'POST /plans/:id/activities/:activityId/reschedule': return event('plans','Study session rescheduled');
    case 'POST /assessments/daily': return event('assessment','Daily assessment submitted',score(result));
    case 'POST /practice/generate': if(result?.generationStatus==='generating'||result?.resumed)return null; return event('plans',result?.mode === 'objective' ? 'Topic assessment generated' : 'Revision practice generated', Array.isArray(result?.questions) ? `${result.questions.length} questions` : '');
    case 'POST /practice/:id/continue': return null; // completion recorded once by the generation service
    case 'POST /practice/:id/submit': return event('plans','Practice assessment submitted',score(result));
    case 'POST /overview/generate': return event('analysis','AI learning overview generated','Start, Stop, Reduce and Reinforce');
    case 'POST /analysis': return event('analysis','Academic analysis generated');
    default: return null;
  }
}
