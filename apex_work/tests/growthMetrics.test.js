import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateGrowth,lagosDay} from '../src/services/learningData/growthMetrics.js';

const report = rows => calculateGrowth(rows,new Date('2026-12-29T12:00:00Z'));
const bucket = (_id,count=1) => ({_id,count,first:new Date(_id)});
const student = (createdAt,daily=[],practice=[]) => ({
  createdAt, daily, practice, profiles:[{subjects:['Maths','Physics','Chemistry']}]
});

test('Lagos midnight and empty denominators', async()=>{
  assert.equal(lagosDay('2026-12-28T23:00:00Z'),'2026-12-29');
  const r=await report([]);
  assert.equal(r.registered,0);
  assert.equal(r.retention[0].rate,null);
  assert.equal(r.activationProxy.rate,null);
  assert.equal(r.firstSubmission,null);
});

test('Monday resets meaningful learning while rolling windows cross weeks',async()=>{
  const r=await report([
    student('2026-12-20',[bucket('2026-12-28')],[bucket('2026-12-29',2)]),
    student('2026-12-20',[],[bucket('2026-12-29',3)]),
    student('2026-12-20',[bucket('2026-12-27',2),bucket('2026-12-28')]),
    student('2026-11-28',[bucket('2026-11-30')])
  ]);
  assert.equal(r.weekStart,'2026-12-28');
  assert.equal(r.weeklyMeaningfulLearners,1);
  assert.deepEqual(r.active,{daily:2,weekly:3,monthly:4});
  assert.deepEqual(r.submissions,{daily:5,practice:5});
});

test('exact retention excludes incomplete days and activation uses days 0–6',async()=>{
  const r=await report([
    student('2026-12-22',[bucket('2026-12-28')]),
    student('2026-12-21',[bucket('2026-12-28')]),
    student('2026-12-28',[bucket('2026-12-29')]),
    {...student('2026-11-28',[bucket('2026-11-29'),bucket('2026-12-28')]),profiles:[{subjects:['a','A','b']}]}
  ]);
  assert.equal(r.profiles,3);
  assert.deepEqual(r.activationProxy,{eligible:3,activated:1,rate:33.3});
  assert.deepEqual(r.retention.map(x=>[x.eligible,x.returned]),[[3,1],[2,1],[1,1]]);
});

test('next calendar week counts distinct returners and hides small cohorts',async()=>{
  const students=Array.from({length:4},()=>student('2026-12-14'));
  assert.deepEqual((await report(students)).weeklyRetention,[]);
  students.push(student('2026-12-20',[bucket('2026-12-21',3)]));
  assert.deepEqual((await report(students)).weeklyRetention,[{weekStart:'2026-12-14',eligible:5,returned:1,rate:20}]);
});

test('complete weeks count people once, exclude today and distinguish sessions',async()=>{
 const r=await report([
   {...student('2026-12-15',[bucket('2026-12-15'),bucket('2026-12-22')],[bucket('2026-12-22',2)]),sessions:[{_id:'completed',count:2}]},
   student('2026-12-21',[bucket('2026-12-21'),bucket('2026-12-29')]),
   student('2026-12-28',[bucket('2026-12-28')]),
   student('2026-12-29')
 ]);
 assert.deepEqual(r.comparison,{previous:2,current:2,returned:1,newcomers:1,withProfile:1,submitted:1});
 assert.deepEqual(r.trend[7],{date:'2026-12-22',joined:0,students:1,daily:1,practice:2});
 assert.equal(r.trend[14].joined,1);
 assert.equal(r.sessions.completed,2);
 assert.equal(r.trend[8].students,0);
});

test('weekly retention keeps gaps and counts distinct returners across assessment types',async()=>{
 const r=await report([
   student('2026-11-01',[bucket('2026-11-24'),bucket('2026-12-01'),bucket('2026-12-21')],[bucket('2026-12-23',4)]),
   student('2026-12-10',[bucket('2026-12-20'),bucket('2026-12-29')])
 ]);
 assert.deepEqual(r.weeks.map(w=>[w.end,w.previous,w.returned]),[
   ['2026-12-07',1,1],['2026-12-14',1,0],['2026-12-21',0,0],['2026-12-28',2,1]
 ]);
});

test('yesterday at the same Lagos time excludes later activity and deduplicates students',async()=>{
 const before={...bucket('2026-12-28',3),byCutoff:2};
 const after={...bucket('2026-12-28'),byCutoff:0};
 const r=await report([student('2026-12-28T12:00Z',[before],[before]),student('2026-12-28T12:01Z',[after])]);
 assert.deepEqual(r.yesterday,{joined:1,students:1,assessments:4});
 assert.equal(r.trend[13].students,2);
});

test('weekly activity separates repeat days, consecutive weeks, gaps and first saved submissions',async()=>{
 const r=await report([
  student('2026-12-01',[bucket('2026-12-21'),bucket('2026-12-22')],[bucket('2026-12-22',2)]),
  student('2026-12-01',[bucket('2026-12-22'),bucket('2026-12-28')],[bucket('2026-12-28')]),
  student('2026-10-01',[{_id:null,first:new Date('2026-10-03'),count:1},bucket('2026-12-22'),bucket('2026-12-24')]),
  student('2026-12-01',[bucket('2026-12-20'),bucket('2026-12-29')]),
  student('2026-12-29',[bucket('2026-12-29')])
 ]);
 assert.deepEqual(r.weeks.at(-1),{end:'2026-12-28',previous:2,returned:1,once:1,repeat:2,consistent:1,first:1,back:1,missed:1});
 for(const w of r.weeks){
  assert.equal(w.once+w.repeat,w.first+w.returned+w.back);
  assert.equal(w.previous,w.missed+w.returned);
 }
 assert.equal(r.comparison.current,3);
});
