import StudyPlan from '../../models/StudyPlan.js';
import User from '../../models/User.js';
import AcademicProfile from '../../models/AcademicProfile.js';
import Assessment from '../../models/Assessment.js';
import AIPractice from '../../models/AIPractice.js';
import { validSubjectCount } from '../subjectPolicy.js';
import { profileProgramme } from '../programmePolicy.js';

const DAY = 86400000;
const timezone = 'Africa/Lagos';
export const lagosDay = date => new Date(+new Date(date) + 3600000).toISOString().slice(0,10);
const dayNumber = date => Date.parse(lagosDay(date)) / DAY;
const label = day => new Date(day * DAY).toISOString().slice(0,10);
const monday = day => day - ((day + 3) % 7);
const rate = (n,d) => d ? Math.round(n / d * 1000) / 10 : null;

// One bucket per relevant day. Collapse older records outside cohort windows
// into a single bucket so even long-lived accounts have bounded output.
export function submissions(model, as, now, recent) {
  return { $lookup: {
    from: model.collection.name, as, localField: '_id', foreignField: 'user',
    let: { joined: '$createdAt' },
    pipeline: [
      { $match: { submittedAt: { $type:'date', $lte:now }, $expr: { $gte:['$submittedAt','$$joined'] } } },
      { $group: {
        _id: { $cond: [
          { $or: [
            { $gte:['$submittedAt',recent] },
            { $lt:['$submittedAt',{ $add:['$$joined',35 * DAY] }] }
          ] },
          { $dateToString: { date:'$submittedAt', format:'%Y-%m-%d', timezone } },
          null
        ] },
        byCutoff: { $sum:{ $cond:[{$lte:['$submittedAt',new Date(+now-DAY)]},1,0] } },
        count: { $sum:1 }, first: { $min:'$submittedAt' }
      } }
    ]
  } };
}

export async function growthSummary(now = new Date()) {
  const recent = new Date((dayNumber(now)-35)*DAY - 3600000);
  const rows = User.aggregate([
    { $match: { role:'student', createdAt:{ $type:'date', $lte:now } } },
    { $project: { createdAt:1 } },
    { $lookup: {
      from:AcademicProfile.collection.name, localField:'_id', foreignField:'user',
      pipeline:[{ $project:{ _id:0, subjects:1, programme:1 } },{ $limit:1 }], as:'profiles'
    } },
    { $lookup: {
      from:StudyPlan.collection.name, localField:'_id', foreignField:'user', as:'sessions',
      pipeline:[
        { $unwind:'$activities' },
        { $group:{ _id:'$activities.status', count:{ $sum:1 } } }
      ]
    } },
    submissions(Assessment,'daily',now,recent),
    submissions(AIPractice,'practice',now,recent),
    { $project:{ _id:0, createdAt:1, profiles:1, sessions:1, daily:1, practice:1 } }
  ]).option({ maxTimeMS:10000 }).cursor({ batchSize:100 });
  return calculateGrowth(rows,now);
}

export async function calculateGrowth(rows, now = new Date()) {
  const today = dayNumber(now), start = monday(today);
  // Compare complete Lagos days. Keep the partial day out of both periods.
  const trend = Array.from({length:15},(_,i)=>({
    date:label(today-14+i), joined:0, students:0, daily:0, practice:0
  }));
  const yesterday={joined:0,students:0,assessments:0};
  const weeks=Array.from({length:4},(_,i)=>({
    end:label(today-1-(3-i)*7),previous:0,returned:0,
    once:0,repeat:0,first:0,back:0,missed:0,consistent:0
  }));
  const sessions = { completed:0, partial:0, skipped:0, scheduled:0 };
  const comparison = { previous:0, current:0, returned:0, newcomers:0, withProfile:0, submitted:0 };
  const active = { daily:0, weekly:0, monthly:0 };
  const submissions = { daily:0, practice:0 };
  const retention = [1,7,30].map(day => ({ day, eligible:0, returned:0 }));
  const activationProxy = { eligible:0, activated:0 };
  const cohorts = new Map();
  let registered=0, profiles=0, newLast7Days=0, weeklyMeaningfulLearners=0;
  let firstRegistration=null, firstSubmission=null;
  for await (const row of rows) {
    const joined = dayNumber(row.createdAt);
    registered++;
    if(joined===today-1 && +new Date(row.createdAt)<=+now-DAY)yesterday.joined++;
    let yesterdayCount=0;
    const signup = trend[joined-today+14];
    if (signup) signup.joined++;
    for (const session of row.sessions || []) {
      if (Object.hasOwn(sessions,session._id)) sessions[session._id] += session.count;
    }
    if (firstRegistration === null || joined < firstRegistration) firstRegistration = joined;
    if (joined >= today-6) newLast7Days++;
    const profile = row.profiles[0];
    const valid = validSubjectCount(profile?.subjects) && profileProgramme(profile);
    if (valid) profiles++;
    const days = new Map();
    let earliest=Infinity;
    for (const kind of ['daily','practice']) {
      for (const bucket of row[kind]) {
        submissions[kind] += bucket.count;
        const first = dayNumber(bucket.first);
        earliest=Math.min(earliest,first);
        if (firstSubmission === null || first < firstSubmission) firstSubmission = first;
        if (bucket._id === null) continue;
        const day = Date.parse(bucket._id) / DAY;
        if(day===today-1)yesterdayCount+=bucket.byCutoff??0;
        const point = trend[day-today+14];
        if (point) point[kind] += bucket.count;
        days.set(day,(days.get(day) || 0) + bucket.count);
      }
    }
    const dates = [...days.keys()];
    for (const day of dates) {
      const point = trend[day-today+14];
      if (point) point.students++;
    }
    if(yesterdayCount){yesterday.students++;yesterday.assessments+=yesterdayCount;}
    // Index 0 is the latest complete week. The fifth week supplies the oldest baseline.
    const periods=Array.from({length:5},()=>({days:0,attempts:0}));
    for(const [day,count] of days){
      const period=periods[Math.floor((today-1-day)/7)];
      if(!period)continue;
      period.days++;
      period.attempts+=count;
    }
    weeks.forEach((w,i)=>{
      const index=3-i;
      const period=periods[index];
      const prior=periods[index+1].days>0;
      if(prior)w.previous++;
      if(!period.days){
        if(prior)w.missed++;
        return;
      }
      if(period.days===1)w.once++;
      else w.repeat++;
      if(period.days>=2 && period.attempts>=3)w.consistent++;
      if(prior)w.returned++;
      else if(earliest>=today-7*(index+1))w.first++;
      else w.back++;
    });
    const current=periods[0].days>0;
    const previous=periods[1].days>0;
    if (previous) comparison.previous++;
    if (current) comparison.current++;
    if (previous && current) comparison.returned++;
    if (joined>=today-7 && joined<today) {
      comparison.newcomers++;
      if (valid) comparison.withProfile++;
      if (current) comparison.submitted++;
    }
    const latest = Math.max(...dates);
    if (latest === today) active.daily++;
    if (latest >= today-6) active.weekly++;
    if (latest >= today-29) active.monthly++;
    const week = dates.filter(d => d >= start);
    if (week.length >= 2 && week.reduce((n,d)=>n+days.get(d),0) >= 3) weeklyMeaningfulLearners++;
    for (const point of retention) {
      if (joined + point.day >= today) continue;
      point.eligible++;
      if (days.has(joined + point.day)) point.returned++;
    }
    if (joined + 7 <= today) {
      activationProxy.eligible++;
      if (valid && dates.some(d=>d < joined+7)) activationProxy.activated++;
    }
    const cohort = monday(joined);
    if (cohort >= start-8*7 && cohort+14 <= start) {
      if (!cohorts.has(cohort)) cohorts.set(cohort,{ weekStart:label(cohort), eligible:0, returned:0 });
      const point = cohorts.get(cohort);
      point.eligible++;
      if (dates.some(d=>d >= cohort+7 && d < cohort+14)) point.returned++;
    }
  }
  const withRate = point => ({ ...point, rate:rate(point.returned,point.eligible) });
  return {
    asOf:now.toISOString(), timezone, weekStart:label(start),
    firstRegistration:firstRegistration === null ? null : label(firstRegistration),
    firstSubmission:firstSubmission === null ? null : label(firstSubmission),
    trend, comparison, sessions, yesterday, weeks,
    registered, profiles, newLast7Days, active, submissions, weeklyMeaningfulLearners,
    retention:retention.map(withRate),
    weeklyRetention:[...cohorts.values()].filter(c=>c.eligible>=5)
      .sort((a,b)=>b.weekStart.localeCompare(a.weekStart)).map(withRate),
    activationProxy:{ ...activationProxy, rate:rate(activationProxy.activated,activationProxy.eligible) },
    limitations:[
      'Only submitted daily and practice assessments count. Study sessions and logins are excluded.',
      'Activation uses the current profile. Historical profile changes and deleted records cannot be reconstructed.',
      'Staff are excluded. Test students cannot yet be distinguished.',
      'Today and the current week are still in progress.'
    ]
  };
}
