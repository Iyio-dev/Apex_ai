// Real network smoke tests using synthetic content only; never sends student data.
import 'dotenv/config';
import {configuredProviders,createAIRouter} from '../src/services/aiRouter.js';
import {schemas} from '../src/services/groqPolicy.js';
const available=configuredProviders({...process.env,AI_PROVIDER_ORDER:'groq,cloudflare'});
function matches(value,schema){
 if(schema.enum&&!schema.enum.includes(value))return false;
 if(schema.type==='string')return typeof value==='string';
 if(schema.type==='integer')return Number.isInteger(value);
 if(schema.type==='array')return Array.isArray(value)&&value.every(v=>matches(v,schema.items));
 if(schema.type==='object')return value!==null&&typeof value==='object'&&!Array.isArray(value)&&schema.required.every(k=>Object.hasOwn(value,k)&&matches(value[k],schema.properties[k]))&&Object.keys(value).every(k=>Object.hasOwn(schema.properties,k));
 return false;
}
const checks=[
 ['analysis','Return currentPosition (string), difficulties, weakAreas, priorities, missingInformation (arrays of strings).',v=>v.currentPosition.length>0],
 ['overview','Return summary and arrays start, stop, reduce, reinforce. Each array must contain one object with action, reason, firstStep, evidence (strings).',v=>['start','stop','reduce','reinforce'].every(k=>v[k].length===1)],
 ['questions','Return questions containing exactly one algebra MCQ for topicId synthetic-algebra, with text, four distinct string options, correctIndex (0-3), explanation and objective.',v=>v.questions.length===1&&v.questions.every(q=>q.topicId==='synthetic-algebra'&&q.options.length===4&&new Set(q.options).size===4&&q.correctIndex>=0&&q.correctIndex<=3)],
 ['plan','Return title and sessions with one session for topicId synthetic-algebra, day 0, minutes 30, priority medium, reason, and objectives (array of strings).',v=>v.sessions.length===1&&v.sessions[0].topicId==='synthetic-algebra'&&v.sessions[0].day===0&&v.sessions[0].minutes===30]
];
for(const name of ['groq','cloudflare']){
 const p=available.find(x=>x.name===name);
 if(!p){console.error(`${name}: NOT CONFIGURED`);process.exitCode=1;continue;}
 const router=createAIRouter({env:{...process.env,AI_PROVIDER_ORDER:name,AI_APPROVED_PROVIDERS:name}});
 for(const [feature,prompt,check] of checks){
  try{
   await router.complete(feature,1500,[{role:'system',content:`Return only JSON. ${prompt} No extra properties.`},{role:'user',content:'Synthetic test: a fictional learner is studying algebra. No actual personal data.'}],v=>matches(v,schemas[feature])&&check(v));
   console.log(`${name} / ${feature}: PASS`);
  }catch(e){console.error(`${name} / ${feature}: FAIL (${e.code||'AI_ERROR'})`);process.exitCode=1;}
 }
}
