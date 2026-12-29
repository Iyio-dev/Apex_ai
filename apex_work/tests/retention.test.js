import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateRetention} from '../src/services/learningData/retention.js';
const now=new Date('2026-12-29T12:00Z');
const day=n=>new Date(Date.UTC(2026,11,n,0));
const row=(joined,days,profile=joined)=>({createdAt:day(joined),daily:days.map(n=>({first:day(n)})),practice:[],profiles:profile?[{subjects:['Maths','English','Physics'],firstValidAt:day(profile)}]:[]});
test('distinct returns, lapses, gap, first, uncertain and current day',async()=>{
 const rows=[row(1,[15,22,23]),row(3,[21,29]),row(1,[4,22]),row(22,[24]),row(3,[27])];
 rows[0].practice.push({first:day(23)});
 const {current,weeks}=await calculateRetention(rows,7,now);
 assert.deepEqual(current,{from:'2026-12-22',to:'2026-12-28',current:4,previous:2,missed:1,returned:1,back:1,first:1,unknown:1});
 assert.deepEqual(weeks[0],current);
});
test('ordered funnel excludes recent signups, checks deadline and median',async()=>{
 const {funnel:f}=await calculateRetention([row(15,[16]),row(16,[19]),row(17,[24]),row(18,[],null),row(19,[20],21),row(22,[22])],7,now);
 assert.deepEqual([f.joined,f.profile,f.submitted,f.medianMinutes,f.noProfile,f.noSubmission,f.unknown,f.waiting],[5,3,2,2880,1,1,1,1]);
});
test('Lagos midnight, partial day, empty denominator and unknown legacy profile',async()=>{
 const item=row(1,[28]);item.daily[0].first=new Date('2026-12-28T23:00Z');
 const r=await calculateRetention([item],28,now);
 assert.equal(r.current.current,0);assert.equal(r.funnel.medianMinutes,null);
 assert.equal(r.current.from,'2026-12-01');
 const legacy=row(20,[21]);delete legacy.profiles[0].firstValidAt;
 assert.equal((await calculateRetention([legacy],7,now)).funnel.unknown,1);
});
