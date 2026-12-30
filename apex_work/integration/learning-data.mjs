import AICall from '../src/models/AICall.js';
// Isolated localhost integration suite. Does not read deployment credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import User from '../src/models/User.js';
import AcademicProfile from '../src/models/AcademicProfile.js';
import Syllabus from '../src/models/Syllabus.js';
import Assessment from '../src/models/Assessment.js';
import AIPractice from '../src/models/AIPractice.js';
import Question from '../src/models/Question.js';
import LearningQuestionReview from '../src/models/LearningQuestionReview.js';
import LearningAIEvent from '../src/models/LearningAIEvent.js';
import LearningAnalysis from '../src/models/LearningAnalysis.js';
import StudyPlan from '../src/models/StudyPlan.js';
import {dateKey} from '../src/utils/date.js';

test('learning data engine on isolated local MongoDB',async t=>{
 process.env.JWT_SECRET=randomBytes(48).toString('hex');delete process.env.GROQ_API_KEY;delete process.env.CLOUDFLARE_API_TOKEN;
 const db='apex_data_qa_'+randomUUID().replaceAll('-','');
 await mongoose.connect(`mongodb://127.0.0.1:${Number(process.env.QA_MONGO_PORT||27017)}/${db}`,{serverSelectionTimeoutMS:5000});
 const server=app.listen(0,'127.0.0.1');
 t.after(async()=>{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();});
 await new Promise(r=>server.once('listening',r));
 await Promise.all([User,AcademicProfile,Syllabus,Assessment,AIPractice,Question,LearningQuestionReview,LearningAIEvent,LearningAnalysis,StudyPlan].map(m=>m.init()));
 const root=`http://127.0.0.1:${server.address().port}/api/v1`;
 const [learner,editor,administrator]=await Promise.all(['student','content_editor','admin'].map(role=>User.create({name:`QA ${role}`,email:`${role}@example.invalid`,password:'syntheticPasswordHash',role})));
 const token=actor=>jwt.sign({id:actor.id,version:0},process.env.JWT_SECRET,{algorithm:'HS256',expiresIn:'10m'});
 const call=(actor,path,method='GET',body)=>fetch(root+path,{method,headers:{...(actor?{Authorization:`Bearer ${token(actor)}`}:{}) ,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 const engine=(path,actor=administrator,method='GET',body)=>call(actor,'/admin/learning-data'+path,method,body);
 const payload=async(response,status=200)=>{assert.equal(response.status,status,await response.clone().text());return (await response.json()).data;};
 const subjects=['Mathematics','Physics','Chemistry','Biology'];
 const syllabus=await Promise.all(subjects.map(subject=>Syllabus.create({subject,programme:'OAU JUPEB',topics:[{name:subject+' QA topic',lectureCovered:true,objectives:['Solve a linear equation']}]})));
 const topic=syllabus[0].topics[0],removed=syllabus[3].topics[0];
 await t.test('growth requires an authenticated administrator',async()=>{
  assert.equal((await call(null,'/admin/learning-data/growth')).status,401);
  assert.equal((await call(null,'/admin/learning-data/student-activity')).status,401);
  for(const actor of [learner,editor])assert.equal((await engine('/student-activity',actor)).status,403);
  for(const actor of [learner,editor]) assert.equal((await engine('/growth',actor)).status,403);
 });
 await t.test('subject switching retains historical records and protects current syllabus scope',async()=>{
  await payload(await call(learner,'/academic/profile','PUT',{subjects,weeklyHours:10}));
  assert.equal((await payload(await call(learner,'/academic/syllabuses'))).length,4);
  await payload(await call(learner,'/academic/profile','PUT',{subjects:subjects.slice(0,3)}));
  assert.equal((await payload(await call(learner,'/academic/syllabuses'))).length,3);
  assert.equal((await call(learner,'/academic/profile','PUT',{subjects:subjects.slice(0,2)})).status,400);
 });
 const dailyQ={text:'Solve the equation x + 1 = 3',subject:'Mathematics',topic:topic.name,topicId:String(topic._id),options:['1','2','3','4'],correctIndex:1,explanation:'Subtract 1 from both sides.',objective:'Solve a linear equation'};
 const daily=await Assessment.create({user:learner._id,day:'2026-11-30',generatedQuestions:[dailyQ,{...dailyQ,text:'An earlier biology question',subject:'Biology',topicId:String(removed._id),topic:removed.name}],answers:[{answer:'2',correct:true},{answer:'1',correct:false}],score:1,submittedAt:new Date()});
 const plan=await StudyPlan.create({user:learner._id,name:'Synthetic plan',source:'rule-based',activities:[]});
 const practice=await AIPractice.create({user:learner._id,plan:plan._id,mode:'revision',questions:[{...dailyQ,text:'Solve x + 3 = 5',topicId:topic._id}],answers:[0],score:0,submittedAt:new Date()});
 await AIPractice.create({user:learner._id,plan:plan._id,mode:'objective',generationStatus:'generating',questions:[{...dailyQ,text:'An unfinished question',topicId:topic._id}]});
 await t.test('growth counts only submitted records and exposes aggregate data',async()=>{
  const report=await payload(await engine('/growth'));
  assert.equal(report.registered,1);
  assert.equal(report.trend.at(-1).students,1);
  assert.equal(report.trend.at(-1).daily,1);
  assert.equal(report.trend.at(-1).practice,1);
  await StudyPlan.collection.updateOne({_id:plan._id},{$set:{activities:[{status:'completed'},{status:'scheduled'}]}});
  assert.deepEqual((await payload(await engine('/growth'))).sessions,{completed:1,scheduled:1,partial:0,skipped:0});
  await StudyPlan.collection.updateOne({_id:plan._id},{$set:{activities:[]}});
  assert.equal(report.profiles,1);
  assert.equal(report.active.daily,1);
  assert.deepEqual(report.submissions,{daily:1,practice:1});
  for(const value of [learner.id,learner.email,dailyQ.text,practice.id]) assert.ok(!JSON.stringify(report).includes(value));
 });

 await LearningAIEvent.create({feature:'questions',provider:'groq',model:'synthetic',outcome:'success',durationMs:12,requests:1,inputTokens:12,outputTokens:4});
 await t.test('authorization, corpus history, selected answers, filters and pagination',async()=>{
  assert.equal((await call(null,'/admin/learning-data/questions')).status,401);
  for(const actor of [learner,editor]){assert.equal((await engine('/questions',actor)).status,403);assert.equal((await engine('/dataset',actor)).status,403);assert.equal((await engine('/reviews/invalid',actor,'PUT',{})).status,403);}
  const all=await payload(await engine('/questions'));assert.equal(all.pagination.total,4);
  assert.equal(all.results.some(r=>r.subject==='Biology'),true);assert.equal(all.results.some(r=>r.state==='generating'),true);
  const row=all.results.find(r=>r.key===`daily:${daily.id}:0`);assert.equal(row.outcome,'correct');assert.equal(row.selectedIndex,1);assert.equal(row.correctIndex,1);assert.ok(row.explanation);
  assert.ok(all.results.every(r=>!('user' in r)&&!('answers' in r)&&!('rawAnswer' in r)));
  const wrong=await payload(await engine('/questions?outcome=incorrect&subject=Mathematics'));assert.equal(wrong.pagination.total,1);assert.equal(wrong.results[0].key,`revision:${practice.id}:0`);
  assert.equal((await payload(await engine('/questions?limit=1'))).results.length,1);
  assert.equal((await engine('/questions?limit=1000')).status,400);
  const history=await payload(await call(learner,'/academic/assessments/results/2026-11-30'));assert.equal(history.review.length,2);
 });
 const key=`daily:${daily.id}:0`;
 const curated={text:dailyQ.text,options:dailyQ.options,correctIndex:1,explanation:dailyQ.explanation,objective:dailyQ.objective};
 const review={status:'approved',difficulty:'medium',tags:['algebra'],notes:'QA only',curated,privacyConfirmed:true};
 await t.test('review, duplicate prevention, bank promotion and revocation preserve original questions',async()=>{
  assert.equal((await engine(`/reviews/${key}`,administrator,'PUT',{...review,privacyConfirmed:false})).status,400);
  await payload(await engine(`/reviews/${key}`,administrator,'PUT',review));
  const queued=await Question.findOne({learningSourceKey:key}).select('+correctAnswer +metadata').lean();
  assert.equal(queued.status,'pending');
  assert.equal(queued.metadata.programme,'oau_jupeb');
  assert.equal(queued.metadata.origin,'ai_generated');
  assert.equal(queued.correctAnswer,'2');
  const reviewed=await payload(await engine('/dataset'));assert.equal(reviewed.pagination.total,1);assert.equal(reviewed.results[0].curated.correctIndex,1);assert.ok(!('reviewedBy' in reviewed.results[0]));
  assert.equal((await engine('/dataset',administrator,'POST',{subject:'Mathematics',topicId:String(topic._id),difficulty:'medium',curated,privacyConfirmed:true})).status,409);
  const manual=await payload(await engine('/dataset',administrator,'POST',{subject:'Mathematics',topicId:String(topic._id),difficulty:'hard',curated:{...curated,text:'Solve a different equation 2x = 4'},privacyConfirmed:true}),201);assert.equal(manual.source,'manual');
  const first=await payload(await engine(`/dataset/${key}/promote`,administrator,'POST'),201);const second=await payload(await engine(`/dataset/${key}/promote`,administrator,'POST'),201);assert.equal(first.id,second.id);
  assert.equal(first.id,String(queued._id));
  assert.equal(await Question.countDocuments(),2);
  assert.equal(await Question.countDocuments({learningSourceKey:manual.key,status:'pending','metadata.origin':'manual'}),1);
  await payload(await engine(`/reviews/${key}`,administrator,'PUT',{...review,status:'rejected',privacyConfirmed:false}));
  assert.equal((await payload(await engine('/dataset'))).pagination.total,1);assert.equal((await payload(await engine('/dataset?status=rejected'))).pagination.total,1);
  assert.equal((await engine(`/dataset/${key}/promote`,administrator,'POST')).status,409);
  const withdrawn=await Question.findById(first.id).select('+history +metadata').lean();
  assert.equal(withdrawn.status,'revoked');
  assert.equal(withdrawn.history[0].status,'pending');
  assert.equal(withdrawn.metadata.objective,curated.objective);
  const original=await Assessment.findById(daily.id).lean();assert.equal(original.generatedQuestions[0].correctIndex,1);assert.equal(original.score,1);
 });
 await t.test('summary and telemetry use actual stored counts',async()=>{
  const summary=await payload(await engine('/summary'));assert.equal(summary.questions,4);assert.equal(summary.answered,3);assert.equal(summary.correct,1);assert.equal(summary.accuracy,33.3);
  const events=await payload(await engine('/ai-events?provider=groq&feature=questions'));assert.equal(events.pagination.total,1);assert.equal(events.results[0].inputTokens,12);
 });
 await t.test('AI reliability separates legacy attempts, partial results, recoveries and missing tokens',async()=>{
  const path='/reliability';
  assert.equal((await call(null,'/admin/learning-data'+path)).status,401);
  for(const actor of [learner,editor])assert.equal((await engine(path,actor)).status,403);
  const before=await payload(await engine(path));
  assert.equal(before.totals,null);
  assert.equal(before.providers.find(r=>r._id==='groq').tokens,16);
  await AICall.insertMany(['success','failure','partial'].map((outcome,i)=>({
    feature:'questions',outcome,attempts:i===1?0:2,durationMs:(i+1)*100
  })));
  await AICall.collection.insertOne({feature:'overview',outcome:'failure',attempts:1,durationMs:1,createdAt:new Date(Date.now()-9*86400000)});
  await LearningAIEvent.create({feature:'topicHelp',provider:'openai',model:'synthetic',outcome:'failure',durationMs:50,httpStatus:429});
  const report=await payload(await engine(path));
  assert.equal(report.days.length,7);
  assert.equal(report.days.at(-1).total,3);
  const t=report.totals;
  assert.deepEqual([t.success,t.partial,t.failure,t.backup,t.recovered,t.noAttempt],[1,1,1,2,1,1]);
  assert.ok(t.times[0]<=t.times[1]);
  const provider=report.providers.find(p=>p._id==='openai');
  assert.equal(provider.limited,1);
  assert.equal(provider.measured,0);
  assert.equal((await payload(await engine('/ai-events?provider=openai&feature=topicHelp'))).pagination.total,1);
  assert.ok(!JSON.stringify(report).includes('synthetic'));
 });
 await t.test('admin-only system health reports only grouped responses and flushes once',async()=>{
  const path='/system-health';
  assert.equal((await call(null,'/admin/learning-data'+path)).status,401);
  for(const actor of [learner,editor])assert.equal((await engine(path,actor)).status,403);
  const before=await payload(await engine(path));
  await call(learner,'/academic/profile');
  await call(null,'/academic/profile');
  await call(learner,'/auth/me');
  const report=await payload(await engine(path));
  assert.equal(report.total.total,before.total.total+2);
  assert.equal(report.total.rejected,before.total.rejected+1);
  assert.ok(Number.isFinite(report.ping));
  assert.equal(report.days.length,7);
  assert.ok(!JSON.stringify(report).includes(learner.id));
  assert.deepEqual((await payload(await engine(path))).total,report.total);
 });
 await t.test('growth ignores orphaned, staff, future and pre-registration submissions',async()=>{
  const orphan = new mongoose.Types.ObjectId();
  const records = [
    [orphan,new Date()], [administrator._id,new Date()],
    [learner._id,new Date(Date.now()+60000)], [learner._id,new Date(0)]
  ];
  await AIPractice.collection.insertMany(records.map(([user,submittedAt])=>({user,submittedAt})));
  const report=await payload(await engine('/growth'));
  assert.deepEqual(report.submissions,{daily:1,practice:1});
  const response=await engine('/student-activity');
  assert.match(response.headers.get('cache-control'),/no-store/);
  const ranked=await payload(response);
  assert.deepEqual(ranked.students,[{name:learner.name,days:1,total:2,last:ranked.through}]);
  await User.deleteOne({_id:learner._id});
  assert.deepEqual((await payload(await engine('/student-activity'))).students,[]);
  const empty=await payload(await engine('/growth'));
  assert.equal(empty.registered,0);
  assert.deepEqual(empty.submissions,{daily:0,practice:0});
 });
});
