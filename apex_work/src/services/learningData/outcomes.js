import User from '../../models/User.js';
import AppError from '../../utils/AppError.js';
import {evidenceRows} from './sharedEvidence.js';
import {lagosDay} from './growthMetrics.js';

const DAY=86400000;
const MIN_GROUP=5;
const round=x=>Math.round(x*10)/10;

// Build the first eligible comparison per topic. Selection never uses correctness.
export function compareTopic(rows,since,end){
  const seen=new Set(), groups=new Map();
  let verified=0, matched=0;
  for(const r of [...rows].sort((a,b)=>a.at-b.at||a.key.localeCompare(b.key))){
    if(!Number.isFinite(r.at)||r.at>=end)continue;
    const repeated=r.tokens.some(token=>seen.has(token));
    for(const token of r.tokens)seen.add(token);
    if(r.at<since||r.at<end-90*DAY||repeated||r.assisted||!r.verified||
       !r.objective||!r.bloom||!r.difficulty||typeof r.correct!=='boolean')continue;
    verified++;
    const key=JSON.stringify([r.subtopic,r.objective,r.bloom,r.difficulty]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(r);
  }
  const pairs=[];
  for(const group of groups.values()){
    const baseline=group.filter(r=>lagosDay(r.at)===lagosDay(group[0].at));
    const later=group.filter(r=>r.at>=end-30*DAY && r.at>=baseline.at(-1).at+3*DAY);
    matched+=Math.min(baseline.length,later.length);
    for(let i=0;i<Math.min(baseline.length,later.length);i++)pairs.push([baseline[i],later[i]]);
  }
  if(matched<3)return {verified,matched};
  const score=i=>100*pairs.filter(pair=>pair[i].correct).length/pairs.length;
  return {verified,matched,before:score(0),after:score(1)};
}

export function summarizeOutcomes(students){
  const exclusions={noProfile:0,noVerified:0,noFollowup:0,tooFew:0};
  const comparisons=[],topics=new Map();
  for(const entries of students){
    if(!entries){exclusions.noProfile++;continue;}
    const valid=entries.filter(x=>x.before!==undefined);
    if(!valid.length){
      if(!entries.some(x=>x.verified))exclusions.noVerified++;
      else if(!entries.some(x=>x.matched))exclusions.noFollowup++;
      else exclusions.tooFew++;
      continue;
    }
    const average=field=>valid.reduce((n,x)=>n+x[field],0)/valid.length;
    comparisons.push({before:average('before'),after:average('after')});
    for(const x of valid){
      if(!topics.has(x.id))topics.set(x.id,{subject:x.subject,name:x.name,rows:[]});
      topics.get(x.id).rows.push(x);
    }
  }
  function stats(list){
    if(list.length<MIN_GROUP)return null;
    const mean=key=>list.reduce((n,x)=>n+x[key],0)/list.length;
    const before=mean('before'),after=mean('after');
    const higher=list.filter(x=>x.after-x.before>1e-8).length;
    const lower=list.filter(x=>x.before-x.after>1e-8).length;
    return {before:round(before),after:round(after),change:round(after-before),
      higher,lower,same:list.length-higher-lower};
  }
  const breakdown=[];
  for(const {subject,name,rows} of topics.values()){
    if(rows.length<MIN_GROUP)continue;
    const weak=rows.filter(x=>x.before<60);
    breakdown.push({subject,name,students:rows.length,...stats(rows),
      recovery:weak.length<MIN_GROUP?null:{eligible:weak.length,recovered:weak.filter(x=>x.after>=60).length}});
  }
  return {participants:students.length,matched:comparisons.length,exclusions,
    scores:stats(comparisons),topics:breakdown.sort((a,b)=>b.students-a.students||a.name.localeCompare(b.name))};
}

export async function outcomesReport(now=new Date()){
  const end=Date.parse(lagosDay(now)+'T00:00:00+01:00');
  const owners=await User.find({role:'student',outcomesSince:{$type:'date',$lte:now}})
    .select('_id outcomesSince').limit(501).lean().maxTimeMS(5000);
  if(owners.length>500)throw new AppError('This group is too large for a live comparison.',503);
  const results=new Map();
  const started=Date.now();
  for(let i=0;i<owners.length;i+=4){
    if(Date.now()-started>15000)throw new AppError('The comparison timed out. Try again later.',503);
    await Promise.all(owners.slice(i,i+4).map(async u=>{
      let buckets;
      try{({buckets}=await evidenceRows(u._id));}
      catch(e){
        if(e instanceof AppError && e.message==='Complete your academic profile first.'){
          results.set(String(u._id),null);return;
        }
        throw e;
      }
      results.set(String(u._id),[...buckets.values()].map(t=>({
        id:t.id,name:t.name,subject:t.subject,...compareTopic(t.rows,+u.outcomesSince,end)
      })));
    }));
  }
  const remaining=await User.find({_id:{$in:owners.map(u=>u._id)},role:'student'})
    .select('_id outcomesSince').lean().maxTimeMS(5000);
  const active=new Map(remaining.map(u=>[String(u._id),+u.outcomesSince]));
  const students=owners.filter(u=>active.get(String(u._id))===+u.outcomesSince).map(u=>results.get(String(u._id)));
  return {from:lagosDay(end-30*DAY),through:lagosDay(end-1),...summarizeOutcomes(students)};
}
