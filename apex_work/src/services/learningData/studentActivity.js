import User from '../../models/User.js';
import Assessment from '../../models/Assessment.js';
import AIPractice from '../../models/AIPractice.js';
import {lagosDay} from './growthMetrics.js';
import {trafficReport} from './traffic.js';

const DAY=86400000;
const startOfHistory=now=>Date.parse(lagosDay(now)+'T00:00:00+01:00')-59*DAY;

// Each input row represents one student. Never sum daily unique counts
// to obtain the number of students across a longer period.
export function activityTotals(accounts,traffic,now){
  const start=startOfHistory(now);
  const days=Array.from({length:60},(_,i)=>{
    const date=lagosDay(start+i*DAY);
    const row=traffic?.days.find(d=>d.day===date);
    return {date,active:0,joined:0,completed:0,partial:Boolean(row?.partial),loads:row?.loads??null,logins:row?.students??null};
  });
  const byDate=new Map(days.map((day,i)=>[day.date,i]));
  const periods=[1,7,30].map(size=>({size,current:0,previous:0}));
  for(const account of accounts){
    const joined=byDate.get(lagosDay(account.createdAt));
    if(joined!=null)days[joined].joined++;
    const seen=new Set();
    for(const {_id:date,n} of [...account.daily,...account.practice]){
      const i=byDate.get(date);
      if(i==null)continue;
      days[i].completed+=n;
      if(!seen.has(i))days[i].active++;
      seen.add(i);
    }
    const ages=[...seen].map(i=>59-i);
    for(const period of periods){
      if(ages.some(age=>age<period.size))period.current++;
      if(ages.some(age=>age>=period.size&&age<2*period.size))period.previous++;
    }
  }
  function totals(rows,active,prior=false){
    const sum=key=>rows.reduce((n,row)=>n+row[key],0);
    const trafficTotal=key=>rows.every(d=>d[key]!=null&&!(prior&&d.partial))?sum(key):null;
    return {active,joined:sum('joined'),completed:sum('completed'),
      loads:trafficTotal('loads'),logins:trafficTotal('logins')};
  }
  const ranges=Object.fromEntries(periods.map(({size,current,previous})=>[size,{
    current:totals(days.slice(-size),current),
    previous:totals(days.slice(-2*size,-size),previous,true)
  }]));
  // Keep the old client response shape empty until installed apps update.
  return {from:days.at(-7).date,through:days.at(-1).date,students:[],
    registered:accounts.length,days:days.slice(-30),ranges};
}

export async function studentActivity(now=new Date()){
  const from=new Date(startOfHistory(now));
  const attempts=(model,as)=>({$lookup:{
    from:model.collection.name,localField:'_id',foreignField:'user',as,let:{joined:'$createdAt'},
    pipeline:[
      {$match:{submittedAt:{$gte:from,$lte:now},$expr:{$gte:['$submittedAt','$$joined']}}},
      {$group:{_id:{$dateToString:{date:'$submittedAt',timezone:'Africa/Lagos',format:'%Y-%m-%d'}},n:{$sum:1}}}
    ]
  }});
  const [accounts,traffic]=await Promise.all([
    User.aggregate([
      {$match:{role:'student',createdAt:{$type:'date',$lte:now}}},
      {$project:{createdAt:1}},
      attempts(Assessment,'daily'),attempts(AIPractice,'practice'),
      {$unset:'_id'}
    ]).option({maxTimeMS:8000}),
    trafficReport(now,60).catch(()=>null)
  ]);
  return activityTotals(accounts,traffic,now);
}
