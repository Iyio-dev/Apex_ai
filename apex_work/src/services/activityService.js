import Activity from '../models/Activity.js';
import { activityEvent, categories } from './activityEvents.js';
import { paginateQuery } from '../utils/paginateQuery.js';
import AppError from '../utils/AppError.js';
export async function recordActivity(req, result) {
  const entry = activityEvent(req.method, req.route?.path, result);
  if (!entry || !req.user?._id) return;
  await writeActivity(req.user._id, entry, req.id);
}
async function writeActivity(user, entry, requestId) {
  // The academic write has already succeeded: logging failures must not make it retryable.
  try { await Activity.create({user, ...entry}); }
  catch { console.warn('Activity log write failed', {requestId, category: entry.category}); }
}
export async function recordDailyCreated(user, requestId) {
  await writeActivity(user, {category:'assessment',title:'Daily assessment generated',detail:'5 questions',destination:'/assessment'}, requestId);
}
export async function listActivity(user, options = {}) {
  const { category, ...paging } = options;
  if (category && !categories.includes(category)) throw new AppError('Invalid activity category',400);
  const page = await paginateQuery({model: Activity, filter: {user, ...(category ? {category} : {})}, options: paging, sort: {createdAt: -1, _id: -1}});
  return {...page, results: page.results.map(({_id,category,title,detail,destination,createdAt})=>({_id,category,title,detail,destination,createdAt}))};
}

export async function recordTopicAssessmentReady(user, count){
 await writeActivity(user,{category:'plans',title:'Topic assessment generated',detail:`${count} questions`,destination:'/plans'});
}
