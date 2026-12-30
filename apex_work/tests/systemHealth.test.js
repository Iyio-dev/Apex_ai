import test from 'node:test';
import assert from 'node:assert/strict';
import {areaFor,addResponse,summarizeHealth} from '../src/services/learningData/systemHealth.js';
test('health excludes admin, tracking, session checks and arbitrary paths',()=>{
  for(const path of ['/auth/me','/academic/admin/access','/admin/learning-data/system-health','/usage/load','/abc'])assert.equal(areaFor(path),null);
  assert.equal(areaFor('/academic/practice/private-id/submit'),'Assessments');
  assert.equal(areaFor('/auth/login'),'Accounts');
  assert.equal(areaFor('/academic/plans/chat'),'Study plans');
});
test('counts responses once, separates 429 and 5xx and respects Lagos midnight',()=>{
  const now=new Date('2026-12-29T23:00Z');
  const row={...summarizeHealth([],now).total,day:'2026-12-30',area:'Accounts'};
  for(const code of [201,304,401,429,503])addResponse(row,code,code===201?3000:25);
  const result=summarizeHealth([row,{...row,day:'2026-12-23'}],now);
  assert.deepEqual(result.total,{total:5,ok:2,rejected:1,limited:1,failed:1,elapsed:3100,slow:1});
  assert.equal(result.days.at(-1).total,5);
  assert.equal(result.days[0].total,0);
});
