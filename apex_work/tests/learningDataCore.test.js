import test from 'node:test';
import assert from 'node:assert/strict';
import {MIN_SUBJECTS,MAX_SUBJECTS,validSubjectCount} from '../src/services/subjectPolicy.js';
import * as ui from '../client/src/lib/subjectPolicy.js';
import {sourceStages,enrichStages,questionKey,escapeRegex} from '../src/services/learningData/questionPipeline.js';
import {questionFingerprint} from '../src/services/learningData/fingerprint.js';
import {buildTopicEvidence,needsPractice,evidencePriority} from '../src/services/learningData/topicEvidence.js';
import {createAIRouter} from '../src/services/aiRouter.js';
import admin from '../src/middleware/adminMiddleware.js';

const three=['Mathematics','Physics','Chemistry'];
test('subject policy accepts 3 and 4, rejects missing, duplicate and excessive selections',()=>{
 for(const s of [three,[...three,'Biology']])assert.equal(validSubjectCount(s),true);
 for(const s of [undefined,null,[],three.slice(0,2),[...three,'Biology','Economics'],[...three,' mathematics '],['','',''],['Mathematics','Physics',3]])assert.equal(validSubjectCount(s),false);
 assert.equal(MIN_SUBJECTS,ui.MIN_SUBJECTS);assert.equal(MAX_SUBJECTS,ui.MAX_SUBJECTS);
 for(const s of [three,[...three,'Biology'],three.slice(0,2),[...three,'Mathematics']])assert.equal(validSubjectCount(s),ui.validSubjectCount(s));
});
test('data-engine permission distinguishes content editors, students and administrators',()=>{
 for(const role of ['student','content_editor',undefined,'admin']){
  let error,called=false;admin({user:{role}},{},e=>{called=true;error=e});assert.equal(called,true);
  if(role==='admin')assert.equal(error,undefined);else assert.equal(error.statusCode,403);
 }
});
test('question corpus uses explicit projection, bounded source filters and literal regex search',()=>{
 const range={$gte:new Date('2026-12-01')};
 for(const source of ['daily','objective','revision']){
  const pipeline=sourceStages(source,{dateRange:range,questionIndex:0,attemptId:'synthetic'});
  assert.equal(pipeline[0].$match._id,'synthetic');assert.equal(pipeline[0].$match.createdAt,range);
  assert.equal(pipeline.some(x=>x.$match?.questionIndex===0),true);
  const projection=pipeline.at(-1).$project;
  for(const key of ['user','answers','rawAnswer','profile','email'])assert.equal(Object.hasOwn(projection,key),false);
  assert.equal(projection.correctIndex,'$items.correctIndex');assert.equal(projection.selectedIndex,1);
 }
 const literal='.*[test](x)?';assert.equal(new RegExp(escapeRegex(literal)).test(literal),true);assert.equal(new RegExp(escapeRegex(literal)).test('anything'),false);
 const extra=enrichStages({syllabus:'syllabuses',review:'reviews'},{search:literal,review:'pending'});
 assert.equal(extra.find(x=>x.$match).$match.reviewStatus,'pending');assert.equal(extra.at(-1).$project['review.reviewedBy'],0);
 assert.equal(questionKey('daily','abc',4),'daily:abc:4');
});
test('exact dataset duplicates are recognized across option order, not different correct answers or topics',()=>{
 const q={text:'Solve x +  2 = 3',options:['1','2','3','4'],correctIndex:0};
 const reordered={text:'Solve x + 2 = 3',options:['4','2','1','3'],correctIndex:2};
 assert.equal(questionFingerprint('topic',q),questionFingerprint('topic',reordered));
 assert.notEqual(questionFingerprint('topic',q),questionFingerprint('topic',{...reordered,correctIndex:1}));
 assert.notEqual(questionFingerprint('topic',q),questionFingerprint('other',q));
 assert.notEqual(questionFingerprint('topic',q),questionFingerprint('topic',{...q,text:q.text.replace('x','X')}));
});
test('topic evidence uses only submitted, in-scope, valid answers and records the sample size',()=>{
 const topics=new Map([['a','Mathematics'],['b','Physics']]);
 const q={topicId:'a',subject:'Mathematics',options:['1','2','3','4'],correctIndex:0};
 const daily=[{submittedAt:new Date(),generatedQuestions:[q,{...q,topicId:'removed'},q],answers:[{answer:'1'},{answer:'2'},{answer:'2'}]}, {generatedQuestions:[q],answers:[{answer:'1'}]}];
 const practice=[{submittedAt:new Date(),questions:[q,{...q,topicId:'b',subject:'Physics'},q,{...q,subject:'Biology'}],answers:[2,0,9,0]}];
 const evidence=buildTopicEvidence(daily,practice,topics);
 assert.deepEqual(evidence.get('a'),{topicId:'a',subject:'Mathematics',answered:3,correct:1,dailyAnswered:2,practiceAnswered:1,accuracy:33});
 assert.equal(evidence.get('b').accuracy,100);assert.equal(evidence.has('removed'),false);
 assert.equal(needsPractice(evidence.get('a')),true);assert.equal(needsPractice({answered:1,accuracy:0}),false);assert.ok(evidencePriority(evidence.get('a'))>0);
});
test('AI router persists only allowlisted metadata across provider fallback, never the request or answer',async()=>{
 const recorded=[];let count=0;
 const router=createAIRouter({env:{GROQ_API_KEY:'secret-test',CLOUDFLARE_API_TOKEN:'secret-cloud',CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),AI_APPROVED_PROVIDERS:'groq,cloudflare'},fetcher:async()=>++count===1?Response.json({error:{code:'test'}},{status:400}):Response.json({choices:[{finish_reason:'stop',message:{content:'{"valid":true,"private":"answer"}'}}],usage:{prompt_tokens:12,completion_tokens:9}}),recordEvent:async event=>recorded.push(event),logger:{info(){},warn(){}}});
 await router.complete('questions',100,[{role:'user',content:'PRIVATE STUDENT TEXT'}],v=>v.valid===true);
 assert.equal(recorded.length,2);assert.equal(recorded[0].outcome,'failure');assert.equal(recorded[1].outcome,'success');assert.equal(recorded[1].inputTokens,12);assert.equal(recorded[1].outputTokens,9);
 const serialized=JSON.stringify(recorded);for(const privateValue of ['secret-test','secret-cloud','PRIVATE STUDENT TEXT','"private"'])assert.equal(serialized.includes(privateValue),false);
});
test('telemetry failures do not break successful educational generation',async()=>{
 const router=createAIRouter({env:{GROQ_API_KEY:'test'},fetcher:async()=>Response.json({choices:[{finish_reason:'stop',message:{content:'{"valid":true}'}}]}),recordEvent:async()=>{throw Error('telemetry unavailable')},logger:{info(){},warn(){}}});
 const result=await router.complete('analysis',100,[],v=>v.valid===true);assert.ok(result.choices[0].message.content.includes('true'));
});
