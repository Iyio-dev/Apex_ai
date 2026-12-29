import User from '../../models/User.js';
import AcademicProfile from '../../models/AcademicProfile.js';
import Assessment from '../../models/Assessment.js';
import AIPractice from '../../models/AIPractice.js';

const DAY=86400000;
export const lagosDay = date => new Date(+new Date(date)+3600000).toISOString().slice(0,10);
const dayNumber = date => Date.parse(lagosDay(date))/DAY;
const rate=(n,d)=>d?Math.round(n/d*1000)/10:null;
export function calculateGrowth(users,profiles,attempts,now=new Date()){
 const today=dayNumber(now), monday=today-((today+3)%7);
 const students=new Map(users.map(u=>[String(u._id),dayNumber(u.createdAt)]));
 const profileIds=new Set(profiles.map(p=>String(p.user)));
 const byUser=new Map(), seen=new Set();
 for(const a of attempts){
  const id=String(a.user), key=a.kind+':'+String(a._id);
  if(!students.has(id)||seen.has(key)||!a.submittedAt)continue;
  const day=dayNumber(a.submittedAt);
  if(day>today||day<students.get(id))continue;
  seen.add(key);
  if(!byUser.has(id))byUser.set(id,[]);
  byUser.get(id).push(day);
 }
 const active=(days)=>[...byUser.values()].filter(ds=>ds.some(d=>d>=today-days+1)).length;
 const weekly=[...byUser.values()].map(ds=>ds.filter(d=>d>=monday));
 const retention=[1,7,30].map(offset=>{
  const eligible=[...students].filter(([,d])=>d+offset<today);
  const returned=eligible.filter(([id,d])=>byUser.get(id)?.includes(d+offset)).length;
  return {day:offset,eligible:eligible.length,returned,rate:rate(returned,eligible.length)};
 });
 const eligible=[...students].filter(([,d])=>d+7<today);
 const activated=eligible.filter(([id,d])=>profileIds.has(id)&&byUser.get(id)?.some(x=>x>=d&&x<=d+7)).length;
 return {asOf:now.toISOString(),timezone:'Africa/Lagos',registered:students.size,profiles:[...students.keys()].filter(id=>profileIds.has(id)).length,newLast7Days:[...students.values()].filter(d=>d>=today-6).length,active:{daily:active(1),weekly:active(7),monthly:active(30)},weeklyMeaningfulLearners:weekly.filter(ds=>ds.length>=3&&new Set(ds).size>=2).length,weekStart:new Date(monday*DAY).toISOString().slice(0,10),retention,activationProxy:{eligible:eligible.length,activated,rate:rate(activated,eligible.length)},limitations:['Only submitted daily and practice assessments qualify; session completions are not yet counted.','Activation uses current profile existence, not historical profile completion time.','Deleted records and designated test accounts cannot be reconstructed; staff excluded.','Current week and rolling active counts include the partial current day.']};
}
export async function growthSummary(){
 const [users,profiles,daily,practice]=await Promise.all([
  User.find({role:'student'}).select('_id createdAt').lean().maxTimeMS(10000),
  AcademicProfile.find({'subjects.0':{$exists:true}}).select('user').lean().maxTimeMS(10000),
  Assessment.find({submittedAt:{$type:'date'}}).select('_id user submittedAt').lean().maxTimeMS(10000),
  AIPractice.find({submittedAt:{$type:'date'}}).select('_id user submittedAt').lean().maxTimeMS(10000)
 ]);
 return calculateGrowth(users,profiles,[...daily.map(a=>({...a,kind:'daily'})),...practice.map(a=>({...a,kind:'practice'}))]);
}
