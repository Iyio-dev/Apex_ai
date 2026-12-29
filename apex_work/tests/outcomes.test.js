import test from 'node:test';
import assert from 'node:assert/strict';
import {compareTopic,summarizeOutcomes} from '../src/services/learningData/outcomes.js';
const day=86400000;
const end=Date.parse('2026-12-29T00:00:00+01:00');
const since=end-14*day;
const batch=(at,prefix,score)=>[0,1,2].map(i=>({at,key:prefix+i,tokens:[prefix+i],objective:'Pitch',subtopic:'frequency',
  bloom:'apply',difficulty:'medium',verified:true,correct:i<score}));
const initial=batch(since,'a',1);
const later=batch(since+3*day,'b',3);
const run=rows=>compareTopic([...initial,...rows],since,end);
test('three fresh pairs after 72 hours, not before, use earliest eligible results',()=>{
  assert.equal(run(batch(since+3*day-1,'b',3)).matched,0);
  assert.equal(run([...later,...batch(since+4*day,'c',0)]).after,100);
  assert.equal(run(batch(end,'b',3)).matched,0);
  assert.equal(compareTopic([...initial,...later],since+1,end).matched,0);
});
test('replay, changed demand, assistance and unverifiable items cannot complete a comparison',()=>{
  for(const patch of [{tokens:['a0']},{difficulty:'hard'},{objective:'volume'},{bloom:'evaluate'},{assisted:true},{verified:false}]){
    assert.equal(run([{...later[0],...patch},...later.slice(1)]).before,undefined);
  }
});
test('five distinct students required for totals, topic and recovery; equal student weights',()=>{
  const low={...run(later),id:'x',subject:'Physics',name:'Sound'};
  const four=Array.from({length:4},()=>[low]);
  assert.equal(summarizeOutcomes(four).scores,null);
  const r=summarizeOutcomes([...four,[low,{...low,id:'y',before:100,after:0}],null,[],[{verified:1,matched:0}],[{verified:4,matched:2}]]);
  assert.equal(r.matched,5);assert.equal(r.scores.after,90);
  assert.equal(r.topics.length,1);
  assert.deepEqual(r.topics[0].recovery,{eligible:5,recovered:5});
  assert.deepEqual(r.exclusions,{noProfile:1,noVerified:1,noFollowup:1,tooFew:1});
});
