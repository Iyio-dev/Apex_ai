import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBrief} from '../src/services/learningData/insights.js';

const end=Date.parse('2026-12-28T23:00Z');
const growth={current:{previous:6,current:4,returned:3,missed:3},
  funnel:{joined:8,waiting:0,profile:4,noProfile:2,unknown:2,noSubmission:3,submitted:1}};
const failure={_id:{signal:'submissionFailed',feature:'daily'},students:5};

test('full Lagos days, prioritised fixes and three actions maximum',()=>{
  const brief=buildBrief(end,growth,[failure],{matched:5,scores:{before:45,after:60}});
  assert.deepEqual([brief.from,brief.to,brief.review],['2026-12-22','2026-12-28','2027-01-05']);
  assert.deepEqual(brief.actions.map(a=>a.owner),['Engineering','Product','Founder']);
  assert.match(brief.actions[1].why,/3 of 4/);
  assert.match(brief.facts.join(' '),/45% then 60%/);
});
test('unavailable sources and lost events do not generate false priorities',()=>{
  const brief=buildBrief(end,null,[failure],null,true);
  assert.deepEqual(brief.actions,[]);
  assert.match(brief.notes.join(' '),/unavailable/);
  assert.match(brief.notes.join(' '),/lost/);
  assert.deepEqual(buildBrief(end,null,[{...failure,students:4}],null).actions,[]);
});
test('unclear profiles are excluded from drop-offs and young signups are separate',()=>{
  const funnel={...growth.funnel,noProfile:2,noSubmission:0,submitted:4,waiting:13};
  const brief=buildBrief(end,{...growth,funnel},null,null);
  assert.match(brief.actions[0].why,/2 of 8/);
  assert.match(brief.facts[0],/13 new accounts/);
  assert.equal(brief.actions.length,2);
});
