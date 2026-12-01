import test from 'node:test';
import assert from 'node:assert/strict';
import { activityEvent } from '../src/services/activityEvents.js';
test('successful academic actions produce specific safe activity records',()=>{
 const cases=[['PUT','/profile'],['PUT','/progress/:topicId'],['POST','/plans'],['POST','/plans/generate'],['POST','/plans/ai-generate'],['PATCH','/plans/:id'],['DELETE','/plans/:id'],['POST','/plans/:id/activities'],['PATCH','/plans/:id/activities/:activityId'],['DELETE','/plans/:id/activities/:activityId'],['POST','/plans/:id/activities/:activityId/reschedule'],['POST','/assessments/daily'],['POST','/practice/generate'],['POST','/practice/:id/submit'],['POST','/overview/generate'],['POST','/analysis']];
 for(const [method,path] of cases){const entry=activityEvent(method,path,{answers:['PRIVATE'],prompt:'SECRET'});assert.ok(entry?.title, path);assert.ok(!JSON.stringify(entry).includes('SECRET'));assert.ok(!JSON.stringify(entry).includes('PRIVATE'));assert.equal(entry.destination,'/'+entry.category);}
});
test('assessment result uses server score only',()=>assert.equal(activityEvent('POST','/assessments/daily',{score:4,total:5}).detail,'Score: 4/5'));
test('study session completion reports real logged time',()=>assert.deepEqual(activityEvent('PATCH','/plans/:id/activities/:activityId',{status:'completed',actualMinutes:45}),{category:'plans',title:'Study session completed',detail:'45 minutes logged',destination:'/plans'}));
test('ordinary reads and content administration do not create student events',()=>{for(const [method,path] of [['GET','/dashboard'],['GET','/activity'],['GET','/assessments/daily'],['POST','/syllabuses'],['DELETE','/questions/:id']])assert.equal(activityEvent(method,path),null)});
