import { z } from 'zod';
import User from '../../models/User.js';
import UsageEvent,{sources,platforms,campaigns} from '../../models/UsageEvent.js';
import {lagosDay} from './growthMetrics.js';

const DAY=86400000;
const HALF_HOUR=1800000;
export const attribution=z.object({
  source:z.enum(sources).default('unknown'), campaign:z.enum(campaigns).default('unknown'),
  platform:z.enum(platforms).default('unknown')
}).strict();
export const publicEvent=z.object({
  allowed:z.literal(true), kind:z.enum(['visit','download']), visit:z.uuid(), tags:attribution
}).strict();

export async function recordPublic({visit,kind,tags},at=new Date()){
  // One visit and at most one download intent per anonymous visit key.
  await UsageEvent.updateOne({key:visit+':'+kind},{$setOnInsert:{kind,at,...tags}},{upsert:true,maxTimeMS:2000});
}

export async function recordAccount(user,kind,id,tags={},at=new Date()){
  if(user.role!=='student'||!user.usageSince) return;
  const owner={_id:user._id,role:'student',usageSince:user.usageSince};
  if(kind==='workspace'){
    // Claim the first opening atomically across tabs. Subsequent foreground signals
    // extend the inactivity window without adding another visit.
    const before=await User.findOneAndUpdate(owner,{$max:{usageLastSeen:at}},
      {projection:{usageLastSeen:1},timestamps:false,maxTimeMS:2000}).lean();
    if(!before || at-before.usageLastSeen<HALF_HOUR) return;
  }
  const key=kind+':'+id;
  const record={kind,user:user._id,consent:user.usageSince,at,...tags};
  await UsageEvent.updateOne({key},{$setOnInsert:record},{upsert:true,maxTimeMS:2000});
  // A withdrawal or deletion may have raced an in-flight write.
  if(!await User.exists(owner).maxTimeMS(2000)) await UsageEvent.deleteOne({key});
}

let pending=0;
let dropped=0;
export const droppedUsage=()=>dropped;
export function enqueueUsage(work){
  if(pending>=32){ dropped++; return; }
  pending++;
  Promise.resolve().then(work).catch(()=>{dropped++;}).finally(()=>{pending--;});
}

export async function setUsage(user,enabled){
  if(enabled){
    await User.updateOne({_id:user._id,role:'student',usageSince:null},{$set:{usageSince:new Date()}});
  }else{
    await User.updateOne({_id:user._id},{$unset:{usageSince:1,usageLastSeen:1}});
    await UsageEvent.deleteMany({user:user._id});
  }
}

const zone='Africa/Lagos';
export async function usageReport(now=new Date()){
  const today=lagosDay(now);
  const start=new Date(today+'T00:00:00+01:00');
  const from=new Date(+start-27*DAY);
  const date={$dateToString:{format:'%Y-%m-%d',date:'$at',timezone:zone}};
  const hour={$hour:{date:'$at',timezone:zone}};
  const group=(fields)=>[
    {$group:{_id:{...fields,user:'$user'},count:{$sum:1}}},
    {$group:{_id:Object.fromEntries(Object.keys(fields).map(k=>[k,'$_id.'+k])),
      students:{$sum:1},events:{$sum:'$count'},repeat:{$sum:{$cond:[{$gte:['$count',2]},1,0]}}}}
  ];
  const [[coverage],[result]]=await Promise.all([
    User.aggregate([
      {$match:{role:'student'}},
      {$group:{_id:null,students:{$sum:1},sharing:{$sum:{$cond:[{$eq:[{$type:'$usageSince'},'date']},1,0]}}}},
      {$unset:'_id'}
    ]).option({maxTimeMS:3000}),
    UsageEvent.aggregate([
    {$match:{at:{$gte:from,$lte:now}}},
    {$lookup:{from:User.collection.name,localField:'user',foreignField:'_id',as:'account',
      pipeline:[{$match:{role:'student',usageSince:{$type:'date'}}},{$project:{usageSince:1,_id:0}}]}},
    {$match:{$or:[{kind:{$in:['visit','download']}},{$expr:{$and:[
      {$eq:[{$size:'$account'},1]},{$eq:['$consent',{$first:'$account.usageSince'}]}
    ]}}]}},
    {$facet:{
      daily:group({day:date,kind:'$kind'}),
      hours:[{$match:{kind:'login'}},...group({hour}),{$match:{students:{$gte:5}}},{$sort:{'_id.hour':1}}],
      totals:group({kind:'$kind'}),
      ...Object.fromEntries(['source','platform','campaign'].map(field=>[field,[
        {$match:{kind:{$in:['visit','registered']}}},
        {$group:{_id:{name:'$'+field,kind:'$kind'},events:{$sum:1}}},
        {$match:{events:{$gte:5}}}
      ]]))
    }}
  ]).option({maxTimeMS:8000})]);
  const days=Array.from({length:28},(_,i)=>{
    const day=lagosDay(+from+i*DAY);
    const row={day};
    for(const x of result.daily.filter(x=>x._id.day===day)){
      row[x._id.kind]=x.events;
      if(x._id.kind==='login')row.signedIn=x.students;
      if(x._id.kind==='workspace')row.opened=x.students;
    }
    return row;
  });
  const totals=Object.fromEntries(result.totals.map(x=>[x._id.kind,
    ['visit','download'].includes(x._id.kind)?{events:x.events}:{students:x.students,events:x.events,repeat:x.repeat}]));
  return {days,totals,coverage:coverage||{students:0,sharing:0},asOf:now,timezone:zone,droppedSinceRestart:dropped,
    hours:result.hours.map(x=>({hour:x._id.hour,students:x.students,logins:x.events})),
    breakdowns:['source','campaign','platform'].flatMap(field=>result[field].map(x=>({field,...x._id,events:x.events})))};
}

// Cover out-of-band removals too. Reports already exclude deleted accounts.
// Delete only the individual stale events selected by the bounded batch.
export async function cleanUsage(now=new Date()){
  const stale=await UsageEvent.aggregate([
    {$match:{user:{$type:'objectId'}}},
    {$lookup:{from:User.collection.name,localField:'user',foreignField:'_id',as:'owner',
      pipeline:[{$project:{usageSince:1,role:1}}]}},
    {$match:{$or:[{'owner.role':{$ne:'student'}},{$expr:{$ne:['$consent',{$first:'$owner.usageSince'}]}}]}},
    {$limit:1000},{$project:{_id:1}}
  ]).option({maxTimeMS:5000});
  if(stale.length)await UsageEvent.deleteMany({_id:{$in:stale.map(x=>x._id)}});
  await User.updateMany({usageLastSeen:{$lt:new Date(+now-90*DAY)}},{$unset:{usageLastSeen:1}},{timestamps:false,maxTimeMS:5000});
}
