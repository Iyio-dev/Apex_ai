import {z} from 'zod';
import User from '../../models/User.js';
import AcademicProfile from '../../models/AcademicProfile.js';
import Assessment from '../../models/Assessment.js';
import AIPractice from '../../models/AIPractice.js';
import LearningEvent from '../../models/LearningEvent.js';
import UsageEvent from '../../models/UsageEvent.js';
import {lagosDay,submissions} from './growthMetrics.js';
import {validSubjectCount} from '../subjectPolicy.js';
import {profileProgramme} from '../programmePolicy.js';

export const retentionQuery=z.object({days:z.enum(['7','28']).default('7').transform(Number)}).strict();
const DAY=86400000;
const midnight=now=>Date.parse(lagosDay(now)+'T00:00:00+01:00');
const range=(a,b)=>({from:lagosDay(a),to:lagosDay(b-1)});
function period(end,days){
  return {...range(end-days*DAY,end),previous:0,current:0,returned:0,missed:0,first:0,back:0,unknown:0};
}
function compare(point,dates,joined,end,days,incomplete){
  const from=end-days*DAY,prior=from-days*DAY;
  const before=dates.some(d=>d>=prior&&d<from);
  const now=dates.some(d=>d>=from&&d<end);
  if(before)point.previous++;
  if(before&&!now)point.missed++;
  if(!now)return;
  point.current++;
  if(before)point.returned++;
  else if(dates.some(d=>d<prior))point.back++;
  else if(incomplete||joined<prior)point.unknown++;
  else point.first++;
}

export async function calculateRetention(rows,days,now){
  const end=midnight(now), mature=end-7*DAY, begin=mature-days*DAY;
  const current=period(end,days);
  const weeks=Array.from({length:4},(_,i)=>period(end-i*7*DAY,7));
  const funnel={...range(begin,mature),joined:0,profile:0,submitted:0,waiting:0,unknown:0,estimated:0};
  const elapsed=[];
  for await(const row of rows){
    const joined=+row.createdAt;
    if(!Number.isFinite(joined)||joined>=end)continue;
    const buckets=[...row.daily,...row.practice];
    const dates=buckets.map(x=>+x.first).filter(t=>t>=joined&&t<end);
    const incomplete=dates.length!==buckets.length;
    compare(current,dates,joined,end,days,incomplete);
    weeks.forEach((w,i)=>compare(w,dates,joined,end-i*7*DAY,7,incomplete));
    if(joined>=mature){funnel.waiting++;continue;}
    if(joined<begin)continue;
    funnel.joined++;
    const p=row.profiles[0];
    const profileAt=+(p?.firstValidAt??p?.createdAt??NaN);
    const first=Math.min(...dates);
    const deadline=joined+7*DAY;
    // Historical edits can hide the order of steps. Do not call these drop-offs.
    if(incomplete || (p&&(!Number.isFinite(profileAt)||profileAt<joined||
      !validSubjectCount(p.subjects)||!profileProgramme(p))) ||
      (first<deadline&&(!p||first<profileAt))){
      funnel.unknown++;
      continue;
    }
    if(!p||profileAt>=deadline)continue;
    funnel.profile++;
    if(!p.firstValidAt)funnel.estimated++;
    if(first>=deadline)continue;
    funnel.submitted++;
    elapsed.push(first-joined);
  }
  elapsed.sort((a,b)=>a-b);
  const i=Math.floor(elapsed.length/2);
  funnel.medianMinutes=elapsed.length?Math.round((elapsed[i]+elapsed[Math.floor((elapsed.length-1)/2)])/120000):null;
  funnel.noProfile=funnel.joined-funnel.profile-funnel.unknown;
  funnel.noSubmission=funnel.profile-funnel.submitted;
  return {days,timezone:'Africa/Lagos',current,prior:range(end-2*days*DAY,end-days*DAY),weeks,funnel};
}

export async function retention(days,now=new Date()){
  const end=midnight(now);
  const rows=User.aggregate([
    {$match:{role:'student',createdAt:{$type:'date',$lt:new Date(end)}}},
    {$project:{createdAt:1}},
    {$lookup:{from:AcademicProfile.collection.name,localField:'_id',foreignField:'user',as:'profiles',
      pipeline:[{$project:{_id:0,createdAt:1,firstValidAt:1,subjects:1,programme:1}},{$limit:1}]}},
    ...[[Assessment,'daily'],[AIPractice,'practice']].map(([model,name])=>
      submissions(model,name,new Date(end-1),new Date(end-56*DAY))),
    {$project:{_id:0,createdAt:1,profiles:1,daily:1,practice:1}}
  ]).option({maxTimeMS:10000}).cursor({batchSize:100});
  return calculateRetention(rows,days,now);
}

// Group at the database boundary. No student identifiers or low-count groups leave it.
export async function eventGroups(days,now=new Date()){
  const end=midnight(now);
  const at={$gte:new Date(end-days*DAY),$lt:new Date(end)};
  const group=async(model,field,match,dimensions)=>{
    const rows=await model.aggregate([
      {$match:{at,...match}},
      {$lookup:{from:User.collection.name,localField:'user',foreignField:'_id',as:'account',
        pipeline:[{$match:{role:'student',[field]:{$type:'date'}}},{$project:{_id:0,[field]:1}}]}},
      {$match:{$expr:{$and:[{$eq:[{$size:'$account'},1]},{$eq:['$consent',{$first:'$account.'+field}]}]}}},
      {$group:{_id:{group:dimensions,user:'$user'},n:{$sum:1}}},
      {$group:{_id:'$_id.group',students:{$sum:1},events:{$sum:'$n'}}},
      {$match:{students:{$gte:5}}},{$sort:{'_id.day':-1,events:-1,'_id.feature':1,'_id.action':1}},{$limit:101}
    ]).option({maxTimeMS:8000});
    return rows.map(({_id,...counts})=>({..._id,...counts}));
  };
  const events=await group(LearningEvent,'learningSince',{},{
    day:{$dateToString:{date:'$at',format:'%Y-%m-%d',timezone:'Africa/Lagos'}},
    feature:'$feature',action:'$action',programme:{$ifNull:['$programme','unknown']}
  });
  const registrations=await group(UsageEvent,'usageSince',{kind:'registered'},{
    source:{$ifNull:['$source','unknown']},campaign:{$ifNull:['$campaign','unknown']},platform:{$ifNull:['$platform','unknown']}
  });
  return {...range(+at.$gte,end),events:events.slice(0,100),more:events.length>100,registrations};
}
