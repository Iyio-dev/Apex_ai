import LearningEvent from "../src/models/LearningEvent.js";
import {saveEvents} from "../src/services/learningData/learningEvents.js";
import {learningReport} from "../src/services/learningData/learningReport.js";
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
import StudyPlan from '../src/models/StudyPlan.js';
import {dateKey} from '../src/utils/date.js';

test('optional learning events on isolated local MongoDB',async t=>{
 process.env.JWT_SECRET=randomBytes(48).toString('hex');delete process.env.GROQ_API_KEY;delete process.env.CLOUDFLARE_API_TOKEN;
 const db='learning_usage_qa_'+randomUUID().replaceAll('-','');
 await mongoose.connect(`mongodb://127.0.0.1:${Number(process.env.QA_MONGO_PORT||27017)}/${db}`,{serverSelectionTimeoutMS:5000});
 const server=app.listen(0,'127.0.0.1');
 t.after(async()=>{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();});
 await new Promise(r=>server.once('listening',r));
 await Promise.all([User,AcademicProfile,Syllabus,Assessment,AIPractice,LearningEvent,StudyPlan].map(m=>m.init()));
 const root=`http://127.0.0.1:${server.address().port}/api/v1`;
 const [learner,editor,administrator]=await Promise.all(['student','content_editor','admin'].map(role=>User.create({name:`QA ${role}`,email:`${role}@example.invalid`,password:'syntheticPasswordHash',role})));
 const token=actor=>jwt.sign({id:actor.id,version:0},process.env.JWT_SECRET,{algorithm:'HS256',expiresIn:'10m'});
 const call=(actor,path,method='GET',body)=>fetch(root+path,{method,headers:{...(actor?{Authorization:`Bearer ${token(actor)}`}:{}) ,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 const engine=(path,actor=administrator,method='GET',body)=>call(actor,'/admin/learning-data'+path,method,body);
 const payload=async(response,status=200)=>{assert.equal(response.status,status,await response.clone().text());return (await response.json()).data;};
 const subjects=['Mathematics','Physics','Chemistry','Biology'];
 const syllabus=await Promise.all(subjects.map(subject=>Syllabus.create({subject,programme:'OAU JUPEB',topics:[{name:subject+' QA topic',lectureCovered:true,objectives:['Solve a linear equation']}]})));
 const topic=syllabus[0].topics[0];
 const report=async()=>payload(await engine('/learning'));
 const share=enabled=>call(learner,'/usage/learning','PUT',{enabled});
 const act=body=>call(learner,'/usage/interaction','POST',body);
 const waitFor=async(feature,action,n=1)=>{
  const filter={feature,action};
  for(let i=0;i<60;i++){
    if(await LearningEvent.countDocuments(filter)===n)return;
    await new Promise(r=>setTimeout(r,25));
  }
  assert.equal(await LearningEvent.countDocuments(filter),n);
 };
 const day=dateKey();
 const question={text:'Private question',subject:topic.subject||subjects[0],topic:topic.name,topicId:String(topic._id),options:['1','2','3','4'],correctIndex:1};
 await payload(await call(learner,'/academic/profile','PUT',{subjects,weeklyHours:10}));
 await Assessment.create({user:learner._id,day,generatedQuestions:[question]});
 await t.test('student choice and admin boundary',async()=>{
  assert.equal((await engine('/learning',learner)).status,403);
  assert.equal((await engine('/learning',editor)).status,403);
  await act({kind:'daily',day});
  assert.equal((await report()).first,null);
  assert.equal((await share(true)).status,200);
  assert.equal((await act({kind:'daily',day,answers:['1']})).status,400);
  assert.equal((await act({kind:'submitted'})).status,400);
 });
 await t.test('ready does not mean started and a late retry cannot double count',async()=>{
  await payload(await call(learner,'/academic/assessments/daily'));
  await waitFor('daily','ready');
  assert.deepEqual((await report()).attempts,[]);
  await act({kind:'daily',day});await waitFor('daily','started');
  await act({kind:'daily',day});await waitFor('daily','resumed');
  const submit=()=>call(learner,'/academic/assessments/daily','POST',{answers:[{question:'0',answer:'2'}]});
  await payload(await submit());
  assert.equal((await submit()).status,409);
  await waitFor('daily','submitted');
  assert.deepEqual((await report()).attempts,[{feature:'daily',started:1,submitted:1,mature:0,unfinished:0}]);
 });
 await t.test('session state transitions, edits, reopen and privacy',async()=>{
  const plan=await payload(await call(learner,'/academic/plans','POST',{name:'Study now',activities:[
    {title:'Private title',date:day,subject:subjects[0],topic:String(topic._id),estimatedMinutes:15}
  ]}),201);
  const path='/academic/plans/'+plan._id+'/activities/'+plan.activities[0]._id;
  const patch=body=>call(learner,path,'PATCH',body);
  assert.equal((await patch({studyState:'paused'})).status,409);
  for(const studyState of ['running','paused','running'])await payload(await patch({studyState}));
  for(const status of ['completed','completed','scheduled','completed'])await payload(await patch({status,feedback:'private notes'}));
  await waitFor('session','reopened');
  const r=await report();
  assert.equal(r.due.completed,undefined);
  const a=r.rows.find(x=>x.feature==='session').actions;
  for(const action of ['scheduled','started','paused','resumed','completed','reopened'])assert.equal(a[action],1,action);
  const stored=JSON.stringify(await LearningEvent.find().lean());
  for(const value of ['Private question','Private title','private notes',learner.email])assert.ok(!stored.includes(value));
  assert.ok(!JSON.stringify(r).includes(learner.id));
 });
 await t.test('practice and revision submissions keep their own type',async()=>{
  const plan=await StudyPlan.findOne({user:learner._id});
  for(const mode of ['objective','revision']){
   const feature=mode==='revision'?'revision':'practice';
   const attempt=await AIPractice.create({user:learner._id,mode,plan:plan._id,questions:[question]});
   await act({kind:'practice',id:attempt.id});
   await waitFor(feature,'started');
   await payload(await call(learner,'/academic/practice/'+attempt.id+'/submit','POST',{answers:[1]}));
   await waitFor(feature,'submitted');
  }
 });
 await t.test('24-hour window, cross-day repeat, feedback and withdrawal',async()=>{
  const owner=await User.findById(learner.id);
  const now=new Date();
  const later=new Date(+now+25*3600000);
  const id=randomUUID();
  await saveEvents(owner,[['revision','started','attempt'],['chat','delivered']],id,now);
  assert.equal((await learningReport(now)).attempts.find(x=>x.feature==='revision').unfinished,0);
  assert.equal((await learningReport(later)).attempts.find(x=>x.feature==='revision').unfinished,1);
  await saveEvents(owner,[['revision','submitted','attempt']],randomUUID(),later);
  const after=await learningReport(later);
  assert.equal(after.attempts.find(x=>x.feature==='revision').unfinished,0);
  assert.equal(after.rows.find(x=>x.feature==='revision').repeat,1);
  const vote=response=>call(learner,'/usage/rating','POST',{response,helpful:true});
  assert.equal((await vote(randomUUID())).status,404);
  await vote(id);await vote(id);await waitFor('chat','helpful');
  assert.equal((await share(false)).status,200);
  await saveEvents(owner,[['chat','requested']],randomUUID());
  assert.equal(await LearningEvent.countDocuments({}),0);
 });

 await t.test('retention validates windows and hides small event groups',async()=>{
  for(const path of ['/retention','/event-groups']){
   assert.equal((await engine(path,learner)).status,403);
   assert.equal((await engine(path+'?days=8')).status,400);
   assert.equal((await engine(path+'?name=x')).status,400);
  }
  const at=new Date(Date.now()-86400000*2);
  const consent=new Date(Date.now()-86400000*12);
  const users=await User.create(Array.from({length:5},(_,i)=>({name:'Tester',email:'test'+i+'@example.invalid',password:randomUUID(),learningSince:consent,createdAt:consent})));
  for(const user of users){
    await AcademicProfile.create({user:user._id,subjects,firstValidAt:consent});
    await Assessment.create({user:user._id,day:'fixture',programme:'jamb_waec',submittedAt:new Date(+consent+60000)});
    await AIPractice.collection.insertOne({user:user._id,submittedAt:at});
    await saveEvents(user,[['daily','submitted','fixture']],randomUUID(),at);
  }
  const report=await payload(await engine('/retention?days=7'));
  assert.equal(report.current.returned,5);
  for(const actor of [learner,editor])assert.equal((await engine('/insights',actor)).status,403);
  for(let i=0;i<6;i++)await saveEvents(users[0],[['daily','submissionFailed']],randomUUID(),at);
  const brief=await payload(await engine('/insights'));
  assert.match(brief.facts.join(' '),/5 of 5 from the previous week returned/);
  assert.match(brief.facts.join(' '),/Daily assessment/);
  assert.ok(!brief.actions.some(a=>a.owner==='Engineering'));
  for(const user of users.slice(1))await saveEvents(user,[['daily','submissionFailed']],randomUUID(),at);
  const updated=await payload(await engine('/insights'));
  assert.match(updated.actions[0].why,/5 students had trouble submitting/);
  assert.ok(!JSON.stringify(brief).includes(users[0].id));
  assert.equal(report.funnel.submitted,5);
  assert.equal(report.funnel.medianMinutes,1);
  const groups=await payload(await engine('/event-groups?days=28'));
  const submissions=groups.events.find(e=>e.action==='submitted');
  assert.equal(submissions.programme,'jamb_waec');
  assert.equal(submissions.students,5);
  assert.ok(!JSON.stringify(groups).includes(users[0].id));
  await User.deleteOne({_id:users[0]._id});
  assert.doesNotMatch((await payload(await engine('/insights'))).facts.join(' '),/Daily assessment/);
  assert.deepEqual((await payload(await engine('/event-groups'))).events,[]);
 });
});
