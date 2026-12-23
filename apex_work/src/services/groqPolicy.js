// Shared Groq request policy. Keep provider schemas simple; Zod still validates
// application-specific ranges, question uniqueness and topic ownership.
import AppError from '../utils/AppError.js';
import {rateLimitError} from '../utils/aiFailure.js';

const string = {type:'string'};
const integer = {type:'integer'};
const array = items => ({type:'array',items});
const object = properties => ({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const advice = object({action:string,reason:string,firstStep:string,evidence:string,practiceStep:string,checkStep:string});
export const schemas = {
 topicHelp:object({explanation:string,check:string}),
 questions:object({questions:array(object({topicId:string,text:string,options:array(string),correctIndex:{type:'integer',enum:[0,1,2,3]},explanation:string,objective:string}))}),
 overview:object({summary:string,start:advice,stop:advice,reduce:advice,reinforce:advice}),
 analysis:object({currentPosition:string,difficulties:array(string),weakAreas:array(string),priorities:array(string),missingInformation:array(string)}),
 plan:object({title:string,sessions:array(object({topicId:string,day:integer,minutes:integer,priority:{type:'string',enum:['low','medium','high']},reason:string,objectives:array(string)}))})
};
const strictModels=new Set(['openai/gpt-oss-20b','openai/gpt-oss-120b','qwen/qwen3.8-27b','meta-models/muse-spark-open']);
export function requestOptions(name,model,maxTokens){
 if(!schemas[name])throw new Error('Unknown AI response schema');
 return {model,temperature:0.2,stream:false,max_completion_tokens:maxTokens,
  ...(strictModels.has(model)?{reasoning_effort:'medium',response_format:{type:'json_schema',json_schema:{name:`apex_${name}`,strict:true,schema:schemas[name]}}}:{response_format:{type:'json_object'}})};
}
export function providerCode(error){return error?.error?.error?.code??error?.error?.code??error?.code;}
export function canRepair(error){
 // Never repeat bad credentials, invalid parameters, or rate-limited requests.
 if(error?.status===400)return providerCode(error)==='json_validate_failed';
 return error?.code==='AI_INVALID_RESPONSE'||(!error?.status&&!error?.statusCode);
}
const cooldowns=new Map();
let active=false;
const pending=[];
function busyError(){const e=new AppError('AI is processing other requests. Please retry shortly.',429,'AI_BUSY');e.status=429;e.retryAfterSeconds=5;return e;}
async function acquire(){
 if(!active){active=true;return;}
 if(pending.length>=4)throw busyError();
 await new Promise((resolve,reject)=>{
  const waiter={resolve};
  const timer=setTimeout(()=>{const index=pending.indexOf(waiter);if(index>=0)pending.splice(index,1);reject(busyError());},8000);
  waiter.resolve=()=>{clearTimeout(timer);resolve();};
  pending.push(waiter);
 });
}
function release(){const next=pending.shift();if(next)next.resolve();else active=false;}
export async function completeJSON(client,name,model,maxTokens,messages){
 await acquire();
 try{
  const until=cooldowns.get(model)||0;
  if(until>Date.now()){
   const e=new AppError('AI usage limit reached. Please wait before trying again.',429,'AI_RATE_LIMITED');
   e.status=429;e.retryAfterSeconds=Math.ceil((until-Date.now())/1000);throw e;
  }
  const result=await client.chat.completions.create({...requestOptions(name,model,maxTokens),messages});
  const choice=result.choices?.[0];
  if(!choice?.message?.content||choice.finish_reason==='length')throw new AppError('AI response was incomplete.',502,'AI_INVALID_RESPONSE');
  return result;
 }catch(error){
  if(error.status===429){if(error instanceof AppError)throw error;const e=rateLimitError(error);cooldowns.set(model,Date.now()+e.retryAfterSeconds*1000);e.status=429;throw e;}
  console.warn('AI generation failure',{feature:name,model,status:error.status,code:providerCode(error),maxCompletionTokens:maxTokens});
  throw error;
 }finally{release();}
}
// Bound individual context fields without modifying the stored syllabus.
export const shortText=(value,max=500)=>String(value??'').slice(0,max);
export const shortList=(values,count=6,max=240)=>(Array.isArray(values)?values:[]).slice(0,count).map(x=>shortText(x,max));
export function compactTopic(t){return {...t,description:shortText(t.description,500),objectives:shortList(t.objectives,5,180),requiredSkills:shortList(t.requiredSkills,4,150),questionTypes:shortList(t.questionTypes,3,120),subtopics:(t.subtopics||[]).slice(0,6).map(s=>typeof s==='string'?shortText(s,120):{name:shortText(s.name,120),objectives:shortList(s.objectives,2,120)})};}
