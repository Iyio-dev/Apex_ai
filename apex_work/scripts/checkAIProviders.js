// Real network smoke tests using synthetic content only; never sends student data.
import 'dotenv/config';
import {configuredProviders,createAIRouter} from '../src/services/aiRouter.js';
import {schemas} from '../src/services/groqPolicy.js';
import {questionMathFormat,assessmentTokenBudget,assessmentQuality} from '../src/services/questionMathFormat.js';
const questionOnly=process.argv.includes('--questions-only');
const runsArg=process.argv.find(x=>x.startsWith('--runs='));
const runs=runsArg?Number(runsArg.split('=')[1]):1;
if(!Number.isInteger(runs)||runs<1||runs>10)throw new Error('--runs must be between 1 and 10');
const providerArg=process.argv.find(x=>x.startsWith('--provider='))?.split('=')[1];
if(providerArg&&!['groq','cloudflare'].includes(providerArg))throw new Error('--provider must be groq or cloudflare');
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
 ['questions',`Generate exactly five original algebra multiple-choice questions, covering different applications and difficulty levels. The root object must have ONLY the key questions, an array of exactly five objects. The object must have these six keys: topicId, text, options, correctIndex, explanation, objective. Set topicId to the literal string synthetic-algebra. Set options to exactly four nonempty distinct strings, correctIndex to an integer from 0 to 3, text to a question of at least 8 characters, explanation and objective to nonempty strings. Example of the required structure (create different questions): {"questions":[{"topicId":"synthetic-algebra","text":"Solve 2x + 1 = 7 for x.","options":["2","3","4","5"],"correctIndex":1,"explanation":"Subtract 1, then divide by 2.","objective":"Solve linear equations."}]}. ${assessmentQuality} ${questionMathFormat}`,v=>v.questions.length===5&&new Set(v.questions.map(q=>q.text.trim().toLowerCase())).size===5&&v.questions.every(q=>q.topicId==='synthetic-algebra'&&q.text.trim().length>=8&&q.options.length===4&&q.options.every(o=>o.trim())&&new Set(q.options.map(o=>o.trim().toLowerCase())).size===4&&q.correctIndex>=0&&q.correctIndex<=3&&q.explanation.trim()&&q.objective.trim())],
 ['plan','Return title and sessions with one session for topicId synthetic-algebra, day 0, minutes 30, priority medium, reason, and objectives (array of strings).',v=>v.sessions.length===1&&v.sessions[0].topicId==='synthetic-algebra'&&v.sessions[0].day===0&&v.sessions[0].minutes===30]
];
for(const name of providerArg?[providerArg]:['groq','cloudflare']){
 const p=available.find(x=>x.name===name);
 if(!p){console.error(`${name}: NOT CONFIGURED`);process.exitCode=1;continue;}
 const router=createAIRouter({env:{...process.env,AI_PROVIDER_ORDER:name,AI_APPROVED_PROVIDERS:name}});
 for(const [feature,prompt,check] of checks){
  if(questionOnly&&feature!=='questions')continue;
  for(let run=1;run<=(questionOnly?runs:1);run++){
  try{
   const accepted=[];
   for(let batch=0;batch<(questionOnly?2:1);batch++){
   const completion=await router.complete(feature,feature==='questions'?assessmentTokenBudget(5):3000,[{role:'system',content:`Return only JSON. ${prompt} No extra properties.`},{role:'user',content:JSON.stringify({context:'Synthetic test: a fictional learner is studying algebra. No actual personal data.',avoidRepeating:accepted})}],v=>{
    const schemaOK=matches(v,schemas[feature]);
    const valid=schemaOK&&Boolean(check(v))&&(feature!=='questions'||v.questions.every(q=>!accepted.includes(q.text.trim().toLowerCase())));
    if(!valid){
     const q=Array.isArray(v.questions)?v.questions[0]:null;
     // Log field names and checks only, not prompts or response contents.
     console.warn('Synthetic validation details', {feature, schemaOK, ...(feature==='questions'?{
      questionCount:Array.isArray(v.questions)?v.questions.length:null,
      missingFields:q&&typeof q==='object'?schemas.questions.properties.questions.items.required.filter(k=>!Object.hasOwn(q,k)):undefined,
      topicIdMatches:q?.topicId==='synthetic-algebra',
      optionCount:Array.isArray(q?.options)?q.options.length:null,
      optionsDistinct:Array.isArray(q?.options)&&q.options.every(o=>typeof o==='string')&&new Set(q.options.map(o=>o.trim().toLowerCase())).size===4,
      correctIndexValid:Number.isInteger(q?.correctIndex)&&q.correctIndex>=0&&q.correctIndex<=3
     }:{})});
    }
    return valid;
   });
   if(feature==='questions')accepted.push(...JSON.parse(completion.choices[0].message.content).questions.map(q=>q.text.trim().toLowerCase()));
   }
   console.log(`${name} / ${feature}: PASS${questionOnly?` (run ${run}/${runs}, ${accepted.length} unique questions)`:''}`);
  }catch(e){console.error(`${name} / ${feature}: FAIL (${e.code||'AI_ERROR'})${questionOnly?` run ${run}/${runs}`:''}`);process.exitCode=1;}
  }
 }
}
