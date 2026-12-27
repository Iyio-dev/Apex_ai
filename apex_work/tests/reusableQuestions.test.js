import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {reviewQuestion,addManual} from '../src/services/learningData/learningDataService.js';
import Question from '../src/models/Question.js';
import Assessment from '../src/models/Assessment.js';
import Practice from '../src/models/AIPractice.js';
import Review from '../src/models/LearningQuestionReview.js';
import Syllabus from '../src/models/Syllabus.js';

const id=()=>String(new mongoose.Types.ObjectId());
const topicId=id(),subId=id(),actor=id(),subject='Physics',objective='Determine speed';
const curated={text:'A cart moves 10 m in 2 s. What is its average speed?',
 options:['2 m/s','5 m/s','10 m/s','20 m/s'],correctIndex:1,explanation:'Divide distance by time.',objective};
const body={curated,privacyConfirmed:true,difficulty:'easy',status:'approved'};
function setup(t,source='daily',overrides={}){
 const key=source+':'+id()+':0',session={},saved=[];
 const row={key,source,topicId,subject,state:'ready',programme:'jamb_waec',...overrides};
 const syllabus={subject,programme:'JAMB / WAEC',topics:[{_id:topicId,objectives:[],subtopics:[{_id:subId,objectives:[objective]}]}]};
 const query=value=>({select(){return this},limit(){return this},session(s){assert.equal(s,session);return this},lean:async()=>value});
 const mock=(model,name,fn)=>t.mock.method(model,name,fn);
 mock(source==='daily'?Assessment:Practice,'aggregate',()=>({allowDiskUse(){return this},option(){return this},exec:async()=>[row]}));
 mock(Syllabus,'findOne',()=>query(syllabus));
 mock(Syllabus,'find',()=>query([syllabus]));
 for(const model of [Review,Question])mock(model,'createIndexes',async()=>{});
 mock(Question.db,'transaction',fn=>fn(session));
 mock(Review,'findOneAndUpdate',async(filter,patch,opts)=>{
  assert.equal(opts.session,session);
  const doc=new Review({...filter,...patch.$set});
  await doc.validate();
  return doc;
 });
 mock(Question,'findOne',()=>({session:async s=>{assert.equal(s,session);return saved[0]}}));
 mock(Question,'find',()=>query([]));
 mock(Question,'exists',()=>({session:async()=>null}));
 mock(Question,'create',async([data],opts)=>{
  assert.equal(opts.session,session);
  const doc=new Question(data);
  await doc.validate();
  saved.push(doc);
  return [doc];
 });
 return {saved,syllabus,run:(fields={})=>reviewQuestion(key,{...body,...fields},actor)};
}
for(const source of ['daily','objective','revision']){
 test(source+' queues a single private-data-free pending copy on approval',async t=>{
  const {saved,run}=setup(t,source,{user:id(),answers:['wrong']});
  await run();await run();
  assert.equal(saved.length,1);
  const q=saved[0];
  assert.equal(q.status,'pending');
  assert.equal(q.metadata.programme,'jamb_waec');
  assert.equal(q.metadata.origin,'ai_generated');
  assert.equal(String(q.metadata.subtopic),subId);
  assert.equal(q.correctAnswer,'5 m/s');
  assert.equal(q.explanation,curated.explanation);
  assert.ok(q.learningSourceKey.startsWith(source+':'));
  assert.ok(!('user' in q)&&!('answers' in q));
 });
}
test('manual content retains its provenance',async t=>{
 const {saved}=setup(t);
 await addManual({topicId,subject,curated,privacyConfirmed:true,difficulty:'easy'},actor);
 assert.equal(saved[0].metadata.origin,'manual');
});
test('bank deliveries do not become new AI questions',async t=>{
 const {saved,run}=setup(t,'revision',{fromBank:true});
 assert.equal((await run()).bankStatus,'bank');
 assert.equal(saved.length,0);
});
test('a draft cannot enter the queue',async t=>{
 const {saved,run}=setup(t,'objective',{state:'generating'});
 await assert.rejects(run(),/finalized/);
 assert.equal(saved.length,0);
});
test('wrong programme blocks promotion',async t=>{
 const {run}=setup(t,'daily',{programme:'oau_jupeb'});
 await assert.rejects(run(),/programme/);
});
test('no invented objective for an activity label',async t=>{
 const {saved,run}=setup(t);
 await run({curated:{...curated,objective:'C1'}});
 assert.equal(saved[0].metadata.objective,undefined);
 assert.equal(saved[0].metadata.subtopic,undefined);
});
test('duplicate insert race retries against the existing stem',async t=>{
 const {run,saved}=setup(t);
 Question.create.mock.mockImplementationOnce(async()=>{throw Object.assign(new Error(),{code:11000})});
 Question.exists.mock.mockImplementationOnce(()=>({session:async()=>null}));
 Question.exists.mock.mockImplementation(()=>({session:async()=>({_id:id()})}));
 assert.equal((await run()).bankStatus,'duplicate');
 assert.equal(Question.db.transaction.mock.callCount(),2);
 assert.equal(saved.length,0);
});
