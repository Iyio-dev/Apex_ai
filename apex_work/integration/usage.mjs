import bcrypt from 'bcryptjs';
import {incrementTraffic,startTraffic,trafficReport} from '../src/services/learningData/traffic.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import User from '../src/models/User.js';
import UsageEvent from '../src/models/UsageEvent.js';
import {recordAccount,usageReport,cleanUsage} from '../src/services/learningData/usage.js';

test('optional usage in a disposable local database',async t=>{
  process.env.JWT_SECRET=randomUUID();
  await mongoose.connect('mongodb://127.0.0.1:'+Number(process.env.QA_MONGO_PORT||27017)+'/usage_'+randomUUID().replaceAll('-',''),{serverSelectionTimeoutMS:5000});
  assert.equal(await trafficReport(),null);
  await startTraffic();
  const server=app.listen(0,'127.0.0.1');
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await mongoose.connection.dropDatabase();await mongoose.disconnect();});
  await Promise.all([User.init(),UsageEvent.init()]);
  const root='http://127.0.0.1:'+server.address().port+'/api/v1';
  const token=u=>jwt.sign({id:String(u._id),version:0},process.env.JWT_SECRET);
  const call=(path,body,actor,method=body?'POST':'GET')=>fetch(root+path,{method,
    headers:{'Content-Type':'application/json',...(actor?{Authorization:'Bearer '+token(actor)}:{})},
    body:body?JSON.stringify(body):undefined});
  const create=role=>User.create({name:role,email:randomUUID()+'@example.invalid',role,password:randomUUID()});
  const admin=await create('admin'), editor=await create('content_editor');
  const credentials={email:'fixture@example.invalid',password:randomUUID()};
  const report='/admin/learning-data/usage';
  const waitFor=async(kind,n)=>{
    for(let i=0;i<60;i++){
      if(await UsageEvent.countDocuments({kind})===n)return;
      await new Promise(r=>setTimeout(r,20));
    }
    assert.equal(await UsageEvent.countDocuments({kind}),n);
  };
  await t.test('server authenticates reads and rejects unsupported browser fields',async()=>{
    assert.equal((await call(report)).status,401);
    assert.equal((await call(report,null,editor)).status,403);
    const data={allowed:true,kind:'visit',visit:randomUUID(),tags:{source:'whatsapp'}};
    for(const extra of [{allowed:false},{kind:'login'},{email:'x'},{tags:{source:'not-approved'}}]){
      assert.equal((await call('/usage/public',{...data,...extra})).status,400);
    }
    for(const kind of ['visit','visit','download','download']){
      assert.equal((await call('/usage/public',{...data,kind})).status,200);
    }
    await waitFor('visit',1);await waitFor('download',1);
    const stats=(await (await call(report,null,admin)).json()).data;
    assert.equal(stats.totals.visit.events,1);
    assert.equal(stats.totals.download.events,1);
    assert.deepEqual(stats.breakdowns,[]);
    assert.equal((await call('/usage/forget',{visits:[data.visit]})).status,200);
    assert.equal(await UsageEvent.countDocuments({}),0);
  });
  const registered=await call('/auth/register',{...credentials,name:'Student'});
  assert.equal(registered.status,201);
  assert.equal((await registered.json()).user.usageEnabled,false);
  const user=await User.findOne({email:credentials.email});
  await t.test('default off, login versus restoration, and concurrent workspace visits',async()=>{
    assert.equal((await call(report,null,user)).status,403);
    await call('/usage/workspace',{},user);
    await call('/auth/login',credentials);
    assert.equal(await UsageEvent.countDocuments({}),0);
    assert.equal((await call('/usage/consent',{enabled:true},user,'PUT')).status,200);
    assert.equal((await call('/auth/login',{...credentials,password:'invalid'})).status,401);
    assert.equal((await call('/auth/login',credentials)).status,200);
    await call('/auth/me',null,user);
    await Promise.all(Array.from({length:4},()=>call('/usage/workspace',{},user)));
    await waitFor('workspace',1);await waitFor('login',1);
    const stats=(await (await call(report,null,admin)).json()).data;
    assert.deepEqual(stats.coverage,{students:1,sharing:1});
    assert.equal(stats.days.at(-1).opened,1);
    assert.equal(stats.days.at(-1).signedIn,1);
    assert.equal(stats.days.at(-1).login,1);
    assert.deepEqual(stats.hours,[]);
    for(const value of [credentials.email,user.id,credentials.password])assert.ok(!JSON.stringify(stats).includes(value));
    const active=await User.findById(user.id);
    await recordAccount(active,'workspace',randomUUID(),{},new Date(+active.usageLastSeen+1800000));
    await waitFor('workspace',2);
    assert.equal((await call('/usage/consent',{enabled:false},user,'PUT')).status,200);
    await recordAccount(active,'login',randomUUID());
    assert.equal(await UsageEvent.countDocuments({user:user._id}),0);
  });
  await t.test('legacy signup payload cannot enable sharing and profile opt-in does not backfill',async()=>{
    const body={name:'New student',email:'new@example.invalid',password:randomUUID()};
    assert.equal((await call('/auth/register',{...body,usage:{}})).status,400);
    const response=await call('/auth/register',{...body,usage:{allowed:true,tags:{campaign:'jamb',source:'school',platform:'pwa'}}});
    assert.equal(response.status,201);
    const actor=await User.findOne({email:body.email});
    assert.equal((await response.json()).user.usageEnabled,false);
    assert.equal(actor.usageSince,undefined);
    await call('/usage/workspace',{},actor);
    assert.equal((await call('/usage/consent',{enabled:true},actor,'PUT')).status,200);
    assert.equal((await call('/auth/logout',{},actor)).status,200);
    await waitFor('logout',1);
    assert.equal(await UsageEvent.countDocuments({user:actor._id}),1);
    assert.equal(await UsageEvent.countDocuments({kind:'registered'}),0);
    const growth=(await (await call('/admin/learning-data/growth',null,admin)).json()).data;
    assert.equal(growth.registered,2);
    assert.equal(await UsageEvent.countDocuments({kind:'login',user:actor._id}),0);
  });
  await t.test('count successful logins once across opt-in changes, never registrations or restored sessions',async()=>{
    const read=async path=>(await (await call(path,null,admin)).json()).data.traffic;
    assert.deepEqual((await (await call(report,null,admin)).json()).data.coverage,{students:2,sharing:1});
    const first=await read(report);
    assert.equal(first.days.at(-1).students,2);
    assert.equal(first.days.at(-1).partial,true);
    assert.equal(first.days.at(-2).students,undefined);
    await startTraffic();
    const password=randomUUID();
    await User.updateOne({_id:admin._id},{$set:{password:await bcrypt.hash(password,4)}});
    assert.equal((await call('/auth/login',{email:admin.email,password})).status,200);
    assert.equal((await call('/usage/load',{students:50})).status,400);
    const loads=await Promise.all(Array.from({length:10},()=>call('/usage/load',{})));
    assert.ok(loads.every(r=>r.status===204));
    const traffic=await read(report);
    assert.equal(traffic.startedAt,first.startedAt);
    assert.equal(traffic.days.at(-1).loads,10);
    assert.equal(traffic.days.at(-1).staff,1);
    assert.equal(traffic.days.at(-1).students,2);
    assert.deepEqual(await read('/admin/learning-data/growth'),traffic);
    const records=await mongoose.connection.collection('traffictotals').find().toArray();
    for(const record of records)assert.ok(Object.keys(record).every(k=>['_id','startedAt','expiresAt','students','staff','loads'].includes(k)));
  });
  await t.test('Lagos midnight starts a separate day and empty covered days show zero',async()=>{
    const tomorrow=new Date(Date.now()+86400000).toLocaleDateString('sv-SE',{timeZone:'Africa/Lagos'});
    const midnight=new Date(tomorrow+'T00:00:00+01:00');
    await incrementTraffic('students',new Date(+midnight-1));
    await incrementTraffic('students',midnight);
    const {days}=await trafficReport(new Date(+midnight+86400000));
    assert.deepEqual(days.slice(-3).map(d=>d.students),[3,1,0]);
  });
  await t.test('five distinct accounts expose a Lagos hour, deletion hides it again',async()=>{
    const at=new Date('2026-12-28T23:15:00Z');
    const people=[];
    for(let i=0;i<5;i++){
      const u=await create('student');
      u.usageSince=new Date(+at-10000);await u.save();people.push(u);
      await recordAccount(u,'login',randomUUID(),{},at);
    }
    const id=randomUUID();
    for(let i=0;i<2;i++)await recordAccount(people[0],'login',id,{},at);
    const stats=await usageReport(at);
    assert.deepEqual(stats.hours,[{hour:0,students:5,logins:6}]);
    assert.equal(stats.days.at(-1).day,'2026-12-29');
    await User.deleteOne({_id:people[0]._id});
    assert.deepEqual((await usageReport(at)).hours,[]);
    await cleanUsage(at);
    assert.equal(await UsageEvent.countDocuments({user:people[0]._id}),0);
    assert.equal(await UsageEvent.countDocuments({kind:'login'}),4);
  });
});
