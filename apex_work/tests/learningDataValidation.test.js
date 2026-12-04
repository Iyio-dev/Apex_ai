import test from 'node:test';
import assert from 'node:assert/strict';
import {profileSchema} from '../src/validators/academicValidators.js';
import AcademicProfile from '../src/models/AcademicProfile.js';
import {matchSyllabuses} from '../src/services/syllabusLookupService.js';
import {corpusQuery,reviewSchema,datasetQuery,manualSchema,dates} from '../src/services/learningData/validation.js';
const subjects=['Mathematics','Physics','Chemistry'];
test('API, Mongo model and syllabus lookup agree on subject-count policy',()=>{
 const syllabuses=[...subjects,'Biology','Economics'].map(subject=>({subject,programme:'JUPEB'}));
 for(const chosen of [subjects,[...subjects,'Biology']]){
  assert.ok(profileSchema.safeParse({subjects:chosen}).success);
  assert.equal(new AcademicProfile({user:'000000000000000000000001',subjects:chosen}).validateSync(),undefined);
  assert.equal(matchSyllabuses(syllabuses,{programme:'OAU JUPEB',subjects:chosen}).length,chosen.length);
 }
 for(const chosen of [subjects.slice(0,2),[...subjects,'Mathematics'],[...subjects,'Biology','Economics']]){
  assert.equal(profileSchema.safeParse({subjects:chosen}).success,false);
  assert.ok(new AcademicProfile({user:'000000000000000000000001',subjects:chosen}).validateSync()?.errors.subjects);
  assert.deepEqual(matchSyllabuses(syllabuses,{programme:'OAU JUPEB',subjects:chosen}),[]);
 }
});
const curated={text:'What is the value of x?',options:['1','2','3','4'],correctIndex:1,explanation:'Substitute 2.',objective:'Solve for x'};
test('approval requires a complete curated copy, explicit confirmation and a difficulty label',()=>{
 const base={status:'approved',difficulty:'medium',curated,privacyConfirmed:true};assert.ok(reviewSchema.safeParse(base).success);
 for(const body of [{...base,privacyConfirmed:false},{...base,difficulty:'unrated'},{...base,curated:undefined},{...base,curated:{...curated,options:['1','1','3','4']}},{...base,curated:{...curated,correctIndex:4}},{...base,notes:'x'.repeat(1501)}])assert.equal(reviewSchema.safeParse(body).success,false);
 assert.ok(reviewSchema.safeParse({status:'rejected'}).success);
 assert.ok(manualSchema.safeParse({subject:'Mathematics',topicId:'000000000000000000000001',difficulty:'medium',curated,privacyConfirmed:true}).success);
});
test('corpus filters reject unsupported fields, invalid dates, nested operators and oversized pages',()=>{
 assert.ok(corpusQuery.safeParse({subject:'Mathematics',source:'daily',search:'x.*',offset:'20',limit:'10'}).success);
 for(const input of [{limit:51},{offset:-1},{from:'2026-02-30'},{from:'2026-12-02',to:'2026-12-01'},{subject:{$ne:null}},{user:'hidden'},{search:'x'.repeat(121)}])assert.equal(corpusQuery.safeParse(input).success,false);
 assert.equal(datasetQuery.parse({}).status,'approved');assert.equal(dates({to:'2026-12-04'}).$lt.toISOString(),'2026-12-05T00:00:00.000Z');
});
