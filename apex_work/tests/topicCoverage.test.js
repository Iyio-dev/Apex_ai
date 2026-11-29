import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCoverageUpdate } from '../src/services/topicCoverageUpdate.js';
import { coverageChanges, coverageOnly } from '../client/src/features/admin/coverageChanges.js';
const syllabusId = 'a'.repeat(24), a = 'b'.repeat(24), b = 'c'.repeat(24);
const original = { subject: 'Biology', topics: [{_id:a, name:'Cell', lectureCovered:false, objectives:['x'.repeat(260)]}, {_id:b,name:'Genetics',lectureCovered:true}] };
test('coverage-only changes ignore unrelated overlong objectives and use stable IDs', () => {
  const draft = structuredClone(original);
  draft.topics[0].lectureCovered = true;
  draft.topics[1].lectureCovered = false;
  assert.equal(coverageOnly(original,draft),true);
  assert.deepEqual(coverageChanges(original,draft),[{topicId:a,lectureCovered:true},{topicId:b,lectureCovered:false}]);
  assert.equal(original.topics[0].lectureCovered,false);
});
test('unchanged flags and new unsaved topics do not produce updates', () => {
  assert.deepEqual(coverageChanges(original,original),[]);
  const draft = {...original,topics:[...original.topics,{name:'New',lectureCovered:true}]};
  assert.deepEqual(coverageChanges(original,draft),[]);
  assert.equal(coverageOnly(original,draft),false);
});
test('content edits do not get silently treated as coverage-only', () => {
  const draft = structuredClone(original); draft.topics[0].name='Changed';
  assert.equal(coverageOnly(original,draft),false);
});
test('atomic update matches all IDs and only sets selected coverage flags', () => {
  const op = buildCoverageUpdate(syllabusId,[{topicId:a,lectureCovered:true},{topicId:b,lectureCovered:false}]);
  assert.deepEqual(op.filter,{_id:syllabusId,'topics._id':{$all:[a,b]}});
  assert.deepEqual(op.update,{$set:{'topics.$[covered].lectureCovered':true,'topics.$[uncovered].lectureCovered':false}});
  assert.deepEqual(op.options,{arrayFilters:[{'covered._id':{$in:[a]}},{'uncovered._id':{$in:[b]}}],runValidators:true});
});
test('reject duplicate, malformed and nonboolean updates', () => {
  for(const changes of [[],[{topicId:a,lectureCovered:true},{topicId:a.toUpperCase(),lectureCovered:false}],[{topicId:'bad',lectureCovered:true}],[{topicId:a,lectureCovered:'true'}]]) assert.throws(()=>buildCoverageUpdate(syllabusId,changes));
});
test('one-sided updates do not include unused filters', () => {
  const op=buildCoverageUpdate(syllabusId,[{topicId:a,lectureCovered:false}]);
  assert.deepEqual(op.update,{$set:{'topics.$[uncovered].lectureCovered':false}});
  assert.equal(op.options.arrayFilters.length,1);
});
