import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Assessment from '../src/models/Assessment.js';
import AcademicOverview from '../src/models/AcademicOverview.js';
import AcademicProfile from '../src/models/AcademicProfile.js';
import AIPractice from '../src/models/AIPractice.js';
import {dateKey} from '../src/utils/date.js';

// Always create a new local database. Never read a deployment URI or provider key.
test('isolated student, editor and assessment workflows',async t=>{
  const port=Number(process.env.QA_MONGO_PORT || 27017);
  const db='apex_qa_'+randomUUID().replaceAll('-','');
  process.env.JWT_SECRET=randomBytes(48).toString('hex');
  delete process.env.GROQ_API_KEY; delete process.env.CLOUDFLARE_API_TOKEN;
  await mongoose.connect(`mongodb://127.0.0.1:${port}/${db}`,{serverSelectionTimeoutMS:5000});
  const server=app.listen(0,'127.0.0.1');
  t.after(async()=>{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();});
  await new Promise(r=>server.once('listening',r));
  const root='http://127.0.0.1:'+server.address().port+'/api/v1';
  async function request(path,method='GET',body,cookie){
    return fetch(root+path,{method,headers:{Origin:'http://localhost:5173','Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  }
  async function register(name){
    const r=await request('/auth/register','POST',{name,email:name+'@example.invalid',password:randomBytes(18).toString('hex')});
    assert.equal(r.status,201);assert.match(r.headers.get('set-cookie'),/HttpOnly/);
    return {id:(await r.json()).user.id,cookie:r.headers.get('set-cookie').split(';')[0]};
  }
  const student=await register('Student'),editor=await register('Editor');
  await User.updateOne({_id:editor.id},{$set:{role:'admin'}});
  const ac=(path,method,body,actor=student)=>request('/academic'+path,method,body,actor.cookie);
  let topic,plan;
  await t.test('role gate and stable topic references on admin edit',async()=>{
    assert.equal((await ac('/admin/access')).status,403);
    const r=await ac('/syllabuses','POST',{programme:'OAU JUPEB',subject:'Biology',topics:[{name:'Cells',lectureCovered:true,subtopics:[{name:'Mitosis'}]}]},editor);
    assert.equal(r.status,201);const syllabus=(await r.json()).data;topic=syllabus.topics[0];
    const edited=await ac('/syllabuses/'+syllabus._id,'PATCH',{topics:[{...topic,courseCode:'001'}]},editor);
    assert.equal(edited.status,200);const saved=(await edited.json()).data.topics[0];
    assert.equal(saved._id,topic._id);assert.equal(saved.subtopics[0]._id,topic.subtopics[0]._id);
  });
  await t.test('profile, understanding, coverage, plan persistence and ownership',async()=>{
    assert.equal((await ac('/profile','PUT',{subjects:['Biology','Mathematics','Physics'],weeklyHours:7})).status,200);
    assert.equal((await ac('/progress/'+topic._id,'PUT',{understanding:3})).status,200);
    assert.equal((await (await ac('/statistics')).json()).data.syllabus.covered,1);
    const r=await ac('/plans/ai-generate','POST',{days:7,minutesPerDay:30,breakDays:[]});assert.equal(r.status,201);
    plan=(await r.json()).data;assert.equal(plan.source,'rule-based');assert.ok(plan.activities.length);
    assert.equal((await ac('/plans/'+plan._id)).status,200);assert.equal((await ac('/plans/'+plan._id,'GET',undefined,editor)).status,404);
  });
  await t.test('daily assessment is scored once and hides grading fields before submission',async()=>{
    const questions=Array.from({length:5},(_,i)=>({text:'Synthetic question '+i,subject:'Biology',topicId:String(topic._id),topic:'Cells',options:['A','B','C','D'],correctIndex:0,explanation:'Fixture'}));
    await Assessment.create({user:student.id,day:dateKey(),generatedQuestions:questions});
    const {data}=await (await ac('/assessments/daily')).json();
    assert.equal(data.questions.length,5);assert.ok(data.questions.every(q=>!('correctIndex' in q)&&!('explanation' in q)));
    const body={answers:data.questions.map(q=>({question:q._id,answer:'A'}))};
    const responses=await Promise.all([ac('/assessments/daily','POST',body),ac('/assessments/daily','POST',body)]);
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);assert.equal((await responses.find(r=>r.ok).json()).data.score,5);
  });
  await t.test('carrying over partial work preserves minutes and rejects a repeat',async()=>{
    const activity=plan.activities[0];
    const path='/plans/'+plan._id+'/activities/'+activity._id;
    assert.equal((await ac(path,'PATCH',{status:'partial'})).status,200);
    const result=await ac(path+'/available','POST',{remaining:10});
    assert.equal(result.status,200);
    const {dates}= (await result.json()).data;
    assert.ok(dates.length);
    const move={remaining:10,date:dates[0]};
    const saved=await ac(path+'/reschedule','POST',move);
    assert.equal(saved.status,200);
    const updated=(await saved.json()).data;
    const original=updated.activities.find(a=>a._id===activity._id);
    assert.equal(original.actualMinutes,20);
    assert.equal(original.status,'partial');
    assert.ok(updated.activities.some(a=>a.status==='scheduled'&&a.estimatedMinutes===10));
    assert.equal((await ac(path+'/reschedule','POST',move)).status,409);
  });
  await t.test('five-question revision accepts all five selections',async()=>{
    const practice=await AIPractice.create({user:student.id,plan:plan._id,mode:'revision',questions:Array.from({length:5},()=>({text:'Review cells',topicId:topic._id,options:['A','B','C','D'],correctIndex:0}))});
    const r=await ac('/practice/'+practice.id+'/submit','POST',{answers:[0,0,0,0,0]});assert.equal(r.status,200);assert.equal((await r.json()).data.score,5);
  });
  await t.test('shared syllabus stays separate when a student switches programmes with the same subjects',async()=>{
    const subjects=['Biology','Mathematics','Physics'];
    const read=async(response,status=200)=>{
      assert.equal(response.status,status,await response.clone().text());
      return (await response.json()).data;
    };
    const records=[];
    await AcademicProfile.updateOne({user:student.id},{$set:{programme:'OAU JUPEB'}});
    await AcademicOverview.create({
      user:student.id,answers:{goal:'Synthetic fixture'},
      contextSnapshot:{profile:{programme:'OAU JUPEB',subjects}},
      overview:{summary:'Advice for the original OAU programme'},
    });
    assert.match((await read(await ac('/overview/latest'))).overview.summary,/OAU/);

    const availableBefore=await read(await ac('/programmes'));
    assert.deepEqual(availableBefore.find(p=>p.id==='jamb_waec').subjects,[]);
    await read(await ac('/profile','PUT',{programme:'jamb_waec',subjects}),400);
    for(const subject of subjects){
      records.push(await read(await ac('/syllabuses','POST',{
        programme:'jamb_waec',subject,topics:[{name:'Shared '+subject,lectureCovered:false}],
      },editor),201));
    }
    const sharedTopic=records[0].topics[0];
    const available=await read(await ac('/programmes'));
    assert.deepEqual(available.find(p=>p.id==='jamb_waec').subjects,subjects);
    const preview=await read(await ac('/syllabuses/preview','POST',{programme:'jamb_waec',subjects}));
    assert.equal(preview.length,3);
    assert.ok(preview.every(record=>record.topics.length===1 && !record.topics[0].lectureCovered));
    assert.deepEqual((await read(await ac('/syllabuses'))).map(s=>s.topics[0]._id),[topic._id]);
    assert.equal((await ac('/syllabuses/'+records[0]._id)).status,404);

    await read(await ac('/profile','PUT',{programme:'jamb_waec',subjects}));
    assert.equal((await read(await ac('/profile'))).programmeId,'jamb_waec');
    assert.equal((await read(await ac('/syllabuses/'+records[0]._id))).topics[0]._id,sharedTopic._id);
    assert.equal((await ac('/progress/'+topic._id,'PUT',{understanding:4})).status,403);
    await read(await ac('/progress/'+sharedTopic._id,'PUT',{understanding:4}));
    assert.equal((await read(await ac('/statistics'))).syllabus.covered,3);
    assert.ok(!(await read(await ac('/plans'))).results.some(result=>result._id===plan._id));
    assert.equal((await ac('/plans/'+plan._id)).status,404);
    assert.equal((await read(await ac('/overview/context'))).context.syllabusTopics.length,3);
    assert.equal(await read(await ac('/overview/latest')),null);

    const blocked=await ac('/assessments/daily');
    assert.equal(blocked.status,409);
    assert.equal((await blocked.json()).code,'DAILY_SELECTION_CHANGED');
    assert.equal((await read(await ac('/dashboard'))).assessment.blockedUntilTomorrow,true);
    const history=await read(await ac('/assessments/results/'+dateKey()));
    assert.equal(history.programme,'OAU JUPEB');
    assert.equal(history.score,5);
    assert.equal((await read(await ac('/practice/scores'))).results[0].programme,'OAU JUPEB');

    const sharedPlan=await read(await ac('/plans/ai-generate','POST',{days:7,minutesPerDay:30,breakDays:[]}),201);
    assert.ok(sharedPlan.activities.length);
    const sharedIds=new Set(records.map(syllabus=>syllabus.topics[0]._id));
    assert.ok(sharedPlan.activities.every(activity=>sharedIds.has(activity.topic)));
    const draft=await read(await ac('/practice/generate','POST',{planId:sharedPlan._id,activityId:sharedPlan.activities[0]._id,mode:'objective'}),201);
    assert.equal(draft.generationStatus,'generating');

    const newStudent=await register('SharedLearner');
    await read(await ac('/profile','PUT',{programme:'jamb_waec',subjects},newStudent));
    const fixture=Array.from({length:5},(_,i)=>({
      text:'Shared synthetic question '+i,subject:'Biology',topicId:sharedTopic._id,topic:sharedTopic.name,
      options:['A','B','C','D'],correctIndex:0,explanation:'Fixture',
    }));
    await Assessment.create({user:newStudent.id,day:dateKey(),programme:'jamb_waec',generatedQuestions:fixture});
    const active=await read(await ac('/assessments/daily','GET',undefined,newStudent));
    assert.equal(active.programme,'JAMB / WAEC');
    assert.ok(active.questions.every(question=>!('correctIndex' in question)));
    await read(await ac('/profile','PUT',{programme:'oau_jupeb',subjects},newStudent));
    assert.equal((await ac('/assessments/daily','GET',undefined,newStudent)).status,409);
    assert.equal((await ac('/assessments/daily','POST',{answers:active.questions.map(q=>({question:q._id,answer:'A'}))},newStudent)).status,409);

    await read(await ac('/profile','PUT',{programme:'oau_jupeb',subjects}));
    assert.match((await read(await ac('/overview/latest'))).overview.summary,/OAU/);
    assert.equal((await ac('/practice/'+draft._id+'/continue','POST')).status,409);
    assert.equal((await read(await ac('/progress')))[0].topic,topic._id);
    assert.equal((await ac('/plans/'+plan._id)).status,200);
    await read(await ac('/profile','PUT',{programme:'jamb_waec',subjects},newStudent));
    const marked=await read(await ac('/assessments/daily','POST',{answers:active.questions.map(q=>({question:q._id,answer:'A'}))},newStudent));
    assert.equal(marked.score,5);
  });
  await t.test('expired and signed-out sessions require authentication',async()=>{
    const expired=jwt.sign({id:student.id,version:0},process.env.JWT_SECRET,{expiresIn:-1});
    assert.equal((await request('/auth/me','GET',undefined,'apex_session='+expired)).status,401);
    assert.equal((await request('/auth/logout','POST',undefined,student.cookie)).status,200);
    assert.equal((await request('/auth/me','GET',undefined,student.cookie)).status,401);
  });
});
