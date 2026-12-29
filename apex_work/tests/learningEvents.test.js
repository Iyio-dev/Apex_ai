import test from 'node:test';
import assert from 'node:assert/strict';
import {classify} from '../src/services/learningData/learningEvents.js';

test('AI outcomes count logical requests without raw content',()=>{
 for(const [path,feature] of [['/plans/chat','chat'],['/evidence/help','help'],['/overview/generate','overview']]){
  for(const failed of [true,false]){
   const events=classify('POST '+path,{}, {},{explanation:'private'},failed);
   assert.deepEqual(events.map(([f,a])=>[f,a]),[[feature,'requested'],[feature,failed?'failed':'delivered']]);
  }
 }
});
test('partial generation, revision, topic draft and submission are distinct',()=>{
 const rows=classify('POST /practice/generate',{}, {mode:'revision'},{generationStatus:'generating'});
 assert.deepEqual(rows.map(x=>x[1]),['requested']);
 assert.deepEqual(classify('POST /practice/:id/continue',{}, {},{mode:'revision',_id:'x'}),[['revision','ready','x']]);
 assert.deepEqual(classify('PUT /:topic/:setId',{setId:'x'},{answered:false},{}),[]);
 assert.deepEqual(classify('POST /:topic/:setId/submit',{setId:'x'}, {},{}),[['topic','submitted','x']]);
});
