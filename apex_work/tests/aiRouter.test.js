import test from 'node:test';
import assert from 'node:assert/strict';
import {createAIRouter,configuredProviders} from '../src/services/aiRouter.js';
const env={GROQ_API_KEY:'test-groq',GEMINI_API_KEY:'test-gemini',OPENROUTER_API_KEY:'test-router',CLOUDFLARE_API_TOKEN:'test-cloud',CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),AI_APPROVED_PROVIDERS:'groq,cloudflare'};
const quiet={info(){},warn(){}};
const messages=[{role:'user',content:'Return JSON.'}];
const ok=(obj={valid:true})=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(obj)}}]});
const bad=(status,code='test_error',headers={})=>Response.json({error:{code}}, {status,headers});
const run=(fetcher,overrides={})=>createAIRouter({env:{...env,...overrides},fetcher,logger:quiet});
const complete=router=>router.complete('analysis',100,messages,v=>v.valid===true);
test('uses Groq primary and sends the existing strict schema',async()=>{const router=run(async(url,opts)=>{assert.match(url,/api.groq.com/);assert.equal(JSON.parse(opts.body).response_format.type,'json_schema');return ok();});await complete(router);});
test('Groq 400 falls through to Cloudflare, with provider-specific parameters',async()=>{let calls=0;await complete(run(async(url,opts)=>{calls++;if(calls===1)return bad(400);assert.match(url,/api.cloudflare.com/);const b=JSON.parse(opts.body);assert.equal(b.max_tokens,100);assert.equal(b.reasoning_effort,undefined);assert.equal(b.response_format.type,'json_object');assert.deepEqual(b.options,{rejectIfBusy:true});return ok();}));assert.equal(calls,2);});
test('known strict schema 400 repairs once using JSON object mode',async()=>{let calls=0;await complete(run(async(url,opts)=>{assert.match(url,/groq/);calls++;if(calls===1)return bad(400,'json_validate_failed');assert.equal(JSON.parse(opts.body).response_format.type,'json_object');return ok();}));assert.equal(calls,2);});
test('rate-limited provider is skipped on subsequent calls',async()=>{let groq=0;const r=run(async url=>{if(url.includes('groq')){groq++;return bad(429,'rate_limit',{'Retry-After':'60'});}return ok();});await complete(r);await complete(r);assert.equal(groq,1);});
test('missing keys and unapproved providers are never contacted',async()=>{let count=0;const r=run(async()=>{count++;return ok();},{GROQ_API_KEY:'',AI_APPROVED_PROVIDERS:'groq'});await assert.rejects(complete(r),{code:'AI_NOT_CONFIGURED'});assert.equal(count,0);});
test('only backup keys work without Groq',async()=>{await complete(run(async url=>{assert.match(url,/cloudflare/);return ok();},{GROQ_API_KEY:''}));});
test('all providers rate limited preserves shortest retry-after',async()=>{let i=0;await assert.rejects(complete(run(async()=>bad(429,'rate_limit',{'Retry-After':String(++i*10)}))),e=>e.status===429&&e.retryAfterSeconds===10);});
test('all provider failures produce safe application error not upstream 400',async()=>{await assert.rejects(complete(run(async()=>bad(400))),{status:503,code:'AI_PROVIDER_UNAVAILABLE'});});
test('partial valid questions preserved only if no provider returns a full batch',async()=>{let i=0;const r=run(async()=>ok({count:++i===2?3:1}));const result=await r.complete('questions',100,messages,v=>v.count);assert.equal(JSON.parse(result.choices[0].message.content).count,3);});
test('provider concurrency skips busy provider',async()=>{let release;const wait=new Promise(r=>release=r);const calls=[];const r=run(async url=>{calls.push(url);if(url.includes('groq'))await wait;return ok();},{AI_PROVIDER_CONCURRENCY:'1'});const first=complete(r);await complete(r);release();await first;assert.match(calls[1],/cloudflare/);});
test('bad account ID is excluded and provider order is deduplicated',()=>{assert.deepEqual(configuredProviders({...env,CLOUDFLARE_ACCOUNT_ID:'bad',AI_PROVIDER_ORDER:'gemini,gemini,cloudflare,groq'}).map(p=>p.name),['groq']);});
test('no response contents, prompts or credentials in operational logs',async()=>{const lines=[];const r=createAIRouter({env,fetcher:async()=>bad(400,'bad test-groq'),logger:{warn:(...args)=>lines.push(args),info:(...args)=>lines.push(args)}});await assert.rejects(complete(r));const log=JSON.stringify(lines);assert.doesNotMatch(log,/test-groq|Return JSON/);});

test('legacy provider credentials and order cannot enable excluded providers',()=>{
 assert.deepEqual(configuredProviders({...env,AI_PROVIDER_ORDER:'gemini,groq,openrouter,cloudflare'}).map(p=>p.name),['groq','cloudflare']);
 assert.deepEqual(configuredProviders({...env,AI_PROVIDER_ORDER:'gemini,openrouter'}),[]);
});
for(const [label,first] of [['invalid JSON',()=>Response.json({choices:[{message:{content:'not json'}}]})],['truncated output',()=>Response.json({choices:[{finish_reason:'length',message:{content:'{}'}}]})],['invalid academic schema',()=>ok({valid:false})],['authentication failure',()=>bad(401)],['network failure',()=>{throw new TypeError('network');}],['server failure',()=>bad(503)]]){
 test(`${label} switches from Groq to Cloudflare`,async()=>{const calls=[];await complete(run(async url=>{calls.push(url);return calls.length===1?first():ok();}));assert.equal(calls.length,2);assert.match(calls[1],/cloudflare/);});
}
test('Cloudflare JSON mode rejection retries without JSON mode once',async()=>{let calls=0;await complete(run(async(url,opts)=>{assert.match(url,/cloudflare/);calls++;const body=JSON.parse(opts.body);if(calls===1){assert.equal(body.response_format.type,'json_object');return bad(400);}assert.equal(body.response_format,undefined);return ok();},{AI_PROVIDER_ORDER:'cloudflare'}));assert.equal(calls,2);});
test('Cloudflare first can fall back to Groq',async()=>{const calls=[];await complete(run(async url=>{calls.push(url);return calls.length===1?bad(503):ok();},{AI_PROVIDER_ORDER:'cloudflare,groq'}));assert.match(calls[0],/cloudflare/);assert.match(calls[1],/groq/);});
for(const feature of ['analysis','overview','questions','plan']){
 test(`${feature} supports both providers independently and failover`,async()=>{for(const provider of ['groq','cloudflare']){await run(async url=>{assert.match(url,new RegExp(provider));return ok();},{AI_PROVIDER_ORDER:provider}).complete(feature,100,messages,v=>v.valid===true);}let calls=0;await run(async()=>++calls===1?bad(429):ok()).complete(feature,100,messages,v=>v.valid===true);assert.equal(calls,2);});
}

test('invalid response diagnostics distinguish truncation, JSON and validator rejection without exposing content',async()=>{
 const cases=[
  [Response.json({choices:[{finish_reason:'length',message:{content:'private sample'}}]}),'finish_length'],
  [Response.json({choices:[{message:{content:'private sample'}}]}),'invalid_json'],
  [ok({valid:false}),'validator_rejected']
 ];
 for(const [response,reason] of cases){
  const logs=[];
  const r=createAIRouter({env:{...env,AI_PROVIDER_ORDER:'groq'},fetcher:async()=>response,logger:{warn:(_,meta)=>logs.push(meta)}});
  await assert.rejects(complete(r),{code:'AI_INVALID_RESPONSE'});
  assert.equal(logs[0].validationReason,reason);
  assert.doesNotMatch(JSON.stringify(logs),/private sample|test-groq/);
 }
});

import {assessmentTokenBudget,assessmentQuality} from '../src/services/questionMathFormat.js';
test('assessment budget increases with batch size and remains bounded',()=>{assert.equal(assessmentTokenBudget(3),4560);assert.equal(assessmentTokenBudget(5),6000);assert.equal(assessmentTokenBudget(10),6000);assert.match(assessmentQuality,/multi-step reasoning/);});
test('assessment uses generous Groq budget and bounded Cloudflare output',async()=>{let calls=0;await run(async(url,opts)=>{const b=JSON.parse(opts.body);if(++calls===1){assert.equal(b.max_completion_tokens,6000);assert.equal(b.reasoning_effort,'medium');return bad(429);}assert.equal(b.max_tokens,4096);assert.equal(b.reasoning_effort,undefined);return ok();}).complete('questions',assessmentTokenBudget(5),messages,v=>v.valid===true);assert.equal(calls,2);});

test('partial question batches do not trip provider cooldown',async()=>{
 let calls=0;
 const router=run(async()=>ok({count:++calls<3?1:3}),{AI_PROVIDER_ORDER:'groq'});
 for(let i=0;i<3;i++){
  const result=await router.complete('questions',100,messages,v=>v.count===3?true:v.count);
  assert.equal(JSON.parse(result.choices[0].message.content).count,i<2?1:3);
 }
 assert.equal(calls,3);
});
test('repeated invalid question output does not disable healthy planning',async()=>{
 let calls=0;
 const router=run(async()=>ok({valid:++calls>2}),{AI_PROVIDER_ORDER:'groq'});
 for(let i=0;i<2;i++)await assert.rejects(router.complete('questions',100,messages,v=>v.valid),{code:'AI_INVALID_RESPONSE'});
 await router.complete('plan',100,messages,v=>v.valid);
 assert.equal(calls,3);
});
test('ten mock study-plan assessments each deliver two validated five-question batches',async()=>{
 let next=0;
 const router=run(async()=>ok({questions:Array.from({length:5},()=>{
  const i=++next;return {topicId:'synthetic-algebra',text:`What is ${i} + 1?`,options:[`${i}`,`${i+1}`,`${i+2}`,`${i+3}`],correctIndex:1,explanation:`Add one to ${i}.`,objective:'Addition'};
 })}),{AI_PROVIDER_ORDER:'groq'});
 for(let runNumber=0;runNumber<10;runNumber++){
  const accepted=[];
  for(let batch=0;batch<2;batch++){
   const result=await router.complete('questions',6000,messages,v=>Array.isArray(v.questions)&&v.questions.length===5&&v.questions.every(q=>q.topicId==='synthetic-algebra'&&q.options.length===4&&new Set(q.options).size===4&&Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<4&&q.explanation&&q.objective));
   accepted.push(...JSON.parse(result.choices[0].message.content).questions);
  }
  assert.equal(accepted.length,10);assert.equal(new Set(accepted.map(q=>q.text)).size,10);
 }
 assert.equal(next,100);
});

test('feature order uses approved JSON providers and falls through on outage',async()=>{
 const calls=[];
 const router=run(async(url,opts)=>{
   const body=JSON.parse(opts.body);
   calls.push([new URL(url).host,body.model,body.max_completion_tokens??body.max_tokens]);
   assert.equal(body.response_format.type,'json_object');
   assert.equal(body.options,undefined);
   return calls.length===1?bad(503):ok();
 },{AI_PROVIDER_ORDER_ANALYSIS:'openai,xai',AI_APPROVED_PROVIDERS:'openai,xai',
    OPENAI_API_KEY:'mock',OPENAI_MODEL:'first',XAI_API_KEY:'mock',XAI_MODEL:'second'});
 await complete(router);
 assert.deepEqual(calls,[['api.openai.com','first',100],['api.x.ai','second',100]]);
});

test('Groq outage falls through Cloudflare to Cohere',async()=>{
 const hosts=[];
 const router=run(async(url,opts)=>{
   hosts.push(new URL(url).hostname);
   if(hosts.length<3)return bad(503);
   assert.equal(JSON.parse(opts.body).model,'command-a-03-2025');
   return ok();
 },{AI_PROVIDER_ORDER:'groq,cloudflare,cohere',AI_APPROVED_PROVIDERS:'groq,cloudflare,cohere',
 COHERE_API_KEY:'mock',COHERE_MODEL:'command-a-03-2025'});
 await complete(router);
 assert.deepEqual(hosts,['api.groq.com','api.cloudflare.com','api.cohere.ai']);
});

for(const repair of [true,false])test('Cloudflare topic help revalidates one retry, repair='+repair,async()=>{
 let calls=0;
 const router=run(async(url,opts)=>{
  const body=JSON.parse(opts.body);
  assert.match(body.messages[0].content,/"explanation"/);
  calls++;
  if(calls===2)assert.equal(body.response_format,undefined);
  return ok({explanation:calls===2&&repair?'7':7,check:'Try 4+5'});
 },{AI_PROVIDER_ORDER:'cloudflare'});
 const pending=router.complete('topicHelp',700,messages,v=>v.explanation==='7'&&!!v.check);
 if(repair)await pending;
 else await assert.rejects(pending,{code:'AI_INVALID_RESPONSE'});
 assert.equal(calls,2);
});

test('one completed call for either backup success or same-provider repair',async()=>{
 for(const [status,code,attempts] of [[429,'rate_limit',2],[400,'json_validate_failed',1]]){
  const calls=[],events=[];
  let sent=0;
  const r=createAIRouter({env,logger:quiet,recordCall:c=>calls.push(c),recordEvent:e=>events.push(e),
   fetcher:async()=>++sent===1?bad(status,code):ok()});
  await complete(r);
  assert.equal(calls.length,1);
  assert.equal(events.length,attempts);
  assert.equal(events.reduce((n,e)=>n+e.requests,0),2);
  assert.deepEqual(calls[0],{feature:'analysis',attempts,outcome:'success',durationMs:calls[0].durationMs});
  assert.ok(calls[0].durationMs>=0);
 }
});
test('final results distinguish partial batches, failures and no eligible provider',async()=>{
 const calls=[];
 const make=(options,fetcher)=>createAIRouter({env:options,logger:quiet,fetcher,recordCall:c=>calls.push(c)});
 await make(env,async()=>ok()).complete('questions',50,messages,()=>1);
 await assert.rejects(complete(make(env,async()=>bad(503))));
 await assert.rejects(complete(make({},async()=>ok())));
 assert.deepEqual(calls.map(c=>[c.outcome,c.attempts]),[['partial',2],['failure',2],['failure',0]]);
});
test('unavailable call reporting cannot break AI output',async()=>{
 await complete(createAIRouter({env,logger:quiet,fetcher:async()=>ok(),recordCall:()=>{throw Error('offline');}}));
});
