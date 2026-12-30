import test from 'node:test';
import assert from 'node:assert/strict';
import {activityTotals} from '../src/services/learningData/studentActivity.js';
const now=new Date('2026-12-30T23:05:00Z');
const bucket=(_id,n=1)=>({_id,n});
const accounts=[
  {createdAt:new Date('2026-10-01'),daily:[bucket('2026-12-31'),bucket('2026-12-30'),bucket('2026-12-24')],practice:[bucket('2026-12-31',2)]},
  {createdAt:now,daily:[],practice:[]}
];
test('deduplicates across sources and across days, using Lagos midnight',()=>{
  const result=activityTotals(accounts,null,now);
  assert.equal(result.through,'2026-12-31');
  assert.equal(result.registered,2);
  assert.deepEqual(result.ranges[1].current,{joined:1,active:1,completed:3,loads:null,logins:null});
  assert.equal(result.ranges[1].previous.active,1);
  assert.equal(result.ranges[7].current.active,1);
  assert.equal(result.ranges[7].current.completed,4);
  assert.equal(result.ranges[7].previous.active,1);
  assert.equal(result.ranges[30].current.completed,5);
  assert.equal(result.ranges[30].previous.active,0);
});
test('student logins count repeats and exclude staff, incomplete periods have no comparison',()=>{
  const days=Array.from({length:60},(_,i)=>({
    day:new Date(Date.UTC(2026,11,31-i)).toISOString().slice(0,10),
    loads:i===0?8:1,students:i===0?3:0,staff:9,partial:i===30
  }));
  const {ranges}=activityTotals([],{days},now);
  assert.equal(ranges[1].current.loads,8);
  assert.equal(ranges[7].current.loads,14);
  assert.equal(ranges[30].current.loads,37);
  assert.equal(ranges[30].previous.loads,null);
  assert.equal(ranges[30].current.logins,3);
  assert.equal(ranges[30].previous.logins,null);
  assert.equal(ranges[7].previous.logins,0);
  assert.equal(ranges[1].current.active,0);
});
