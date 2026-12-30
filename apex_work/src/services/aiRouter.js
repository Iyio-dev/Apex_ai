import AppError from '../utils/AppError.js';
import {rateLimitError} from '../utils/aiFailure.js';
import {schemas,requestOptions} from './groqPolicy.js';

const names=['groq','cloudflare','openai','xai','cohere'];
const invalid=(reason='validation_failed')=>Object.assign(new AppError('AI response failed validation.',502,'AI_INVALID_RESPONSE'),{validationReason:reason});
const operational=(message,status,code)=>Object.assign(new AppError(message,status,code),{status});
const positive=(raw,fallback,min,max)=>Math.max(min,Math.min(max,Number(raw)||fallback));
const configured=value=>typeof value==='string'&&value.trim()&&!value.startsWith('replace-with-');

export function configuredProviders(env=process.env){
 const entries={
  cohere:{key:env.COHERE_API_KEY,model:env.COHERE_MODEL,url:'https://api.cohere.ai/compatibility/v1/chat/completions'},
  openai:{key:env.OPENAI_API_KEY,model:env.OPENAI_MODEL,url:'https://api.openai.com/v1/chat/completions'},
  xai:{key:env.XAI_API_KEY,model:env.XAI_MODEL,url:'https://api.x.ai/v1/chat/completions'},
  groq:{key:env.GROQ_API_KEY,model:env.GROQ_MODEL||'openai/gpt-oss-20b',url:'https://api.groq.com/openai/v1/chat/completions'},
  cloudflare:{key:env.CLOUDFLARE_API_TOKEN,model:env.CLOUDFLARE_MODEL||'@cf/meta/llama-3.3-70b-instruct-fp8-fast',url:`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID?.trim()||'')}/ai/v1/chat/completions`}
 };
 const order=(env.AI_PROVIDER_ORDER||names.join(',')).split(',').map(x=>x.trim().toLowerCase());
 return [...new Set(order)].filter(name=>names.includes(name)).filter(name=>{
  if(!configured(entries[name].model)||!configured(entries[name].key))return false;
  if(name==='cloudflare'&&!/^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID?.trim()||''))return false;
  return true;
 }).map(name=>({name,...entries[name],key:entries[name].key.trim()}));
}

function bodyFor(provider,feature,maxTokens,messages,relaxed=false){
 const {name,model}=provider;
 if(name==='openai'||name==='xai'||name==='cohere'){
  const limit=name==='openai'?'max_completion_tokens':'max_tokens';
  return {model,messages,[limit]:maxTokens,response_format:{type:'json_object'}};
 }
 if(name==='groq'){
  const options=requestOptions(feature,model,maxTokens);
  if(relaxed||!['openai/gpt-oss-20b','openai/gpt-oss-120b'].includes(model))options.response_format={type:'json_object'};
  return {...options,messages};
 }
 // Only send parameters supported by the specific provider. The application
 // validates the output even when the upstream model has no JSON mode.
 if(['questions','plan','overview'].includes(feature)){
  const format=' Return only JSON matching this schema. Copy supplied topic IDs exactly. Use JSON numbers for integers. '+JSON.stringify(schemas[feature]);
  messages=messages[0]?.role==='system'?[{...messages[0],content:messages[0].content+format},...messages.slice(1)]:[{role:'system',content:format},...messages];
 }
 if(feature==='topicHelp'){
  const format=' Return only one JSON object shaped like {"explanation":"A short explanation in words","check":"A practice question"}. Both values must be nonempty strings, including numerical answers. No markdown or nested fields.';
  messages=messages[0]?.role==='system'
   ? [{...messages[0],content:messages[0].content+format},...messages.slice(1)]
   : [{role:'system',content:format.trim()},...messages];
 }
 const body={model,messages,stream:false,max_tokens:Math.min(maxTokens,4096),temperature:0.2};
 // JSON mode is supported by the default Cloudflare model; other model
 // overrides use prompt-guided JSON with the same application validation.
 return {...body,...(!relaxed&&model==='@cf/meta/llama-3.3-70b-instruct-fp8-fast'?{response_format:{type:'json_object'}}:{}),options:{rejectIfBusy:true}};
}
function sanitizedCode(value){return typeof value==='string'&&/^[a-zA-Z0-9_.-]{1,64}$/.test(value)?value:undefined;}
async function send(fetcher,p,body,timeout){
 const response=await fetcher(p.url,{method:'POST',headers:{Authorization:`Bearer ${p.key}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(timeout),redirect:'error'});
 let result;
 try{result=await response.json();}catch{if(response.ok)throw invalid('invalid_http_json');}
 if(!response.ok||result?.error){
  const error=new Error('AI upstream rejected request');
  error.status=response.ok?(Number(result?.error?.code)||502):response.status;
  error.providerCode=sanitizedCode(result?.error?.code);
  error.headers=response.headers;
  throw error;
 }
 return result;
}
function validateResult(result,validate){
 const choice=result?.choices?.[0];
 if(!choice)throw invalid('missing_choice');
 if(['length','content_filter','tool_calls','error'].includes(choice.finish_reason))throw invalid(`finish_${choice.finish_reason}`);
 if(typeof choice.message?.content!=='string'||!choice.message.content.trim())throw invalid('missing_content');
 const cleaned=choice.message.content.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/i,'');
 let parsed, verdict;
 try{parsed=JSON.parse(cleaned);}catch{throw invalid('invalid_json');}
 if(!parsed||typeof parsed!=='object')throw invalid('invalid_root');
 try{verdict=validate?validate(parsed,cleaned):true;}catch{throw invalid('validator_exception');}
 if(verdict!==true&&!(Number.isInteger(verdict)&&verdict>0))throw invalid('validator_rejected');
 return {result:{...result,choices:[{...choice,message:{...choice.message,content:cleaned}},...result.choices.slice(1)]},verdict};
}

// State is local to each server process, never persisted with credentials or prompts.
export function createAIRouter({env=process.env,fetcher=globalThis.fetch,now=Date.now,logger=console,recordCall=()=>{},recordEvent=async()=>{}}={}){
 const state=new Map(),reported=new Set();
 const record=async event=>{try{await recordEvent(event);}catch{logger.warn?.("AI telemetry unavailable",{feature:event.feature,provider:event.provider});}};
 const safeCount=value=>Number.isSafeInteger(value)&&value>=0?value:undefined;
 const getState=p=>{const id=`${p.name}:${p.model}`;if(!state.has(id))state.set(id,{active:0,until:0,failures:0});return state.get(id);};
 async function complete(feature,maxTokens,messages,validate){
  if(!schemas[feature])throw new Error('Unknown AI feature');
  const started=now();
  const call={feature,attempts:0,outcome:'failure'};
  try{
   return await route(feature,maxTokens,messages,validate,call);
  }finally{
   // Never retain messages, identifiers, errors or responses.
   try{
    const saved=recordCall({...call,durationMs:Math.max(0,now()-started)});
    Promise.resolve(saved).catch(()=>{});
   }catch{/* Reporting must not change the result or mask a provider error. */}
  }
 }
 async function route(feature,maxTokens,messages,validate,call){
  const order=env['AI_PROVIDER_ORDER_'+feature.toUpperCase()];
  const providers=configuredProviders(order?{...env,AI_PROVIDER_ORDER:order}:env);
  if(!reported.has(feature)){
   const listed=(order||env.AI_PROVIDER_ORDER||names.join(',')).toLowerCase().split(',').map(x=>x.trim());
   const approvedNames=(env.AI_APPROVED_PROVIDERS||'groq').toLowerCase().split(',').map(x=>x.trim());
   const reason=!listed.includes('cloudflare')?'excluded by order':
     !approvedNames.includes('cloudflare')?'not approved':
     !configured(env.CLOUDFLARE_API_TOKEN)?'missing token':
     !/^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID?.trim()||'')?'invalid account ID':
     !providers.some(p=>p.name==='cloudflare')?'invalid model':'eligible';
   logger.info?.('Cloudflare routing '+feature+' '+reason);
   reported.add(feature);
  }
  if(!providers.length)throw operational('AI provider is not configured.',503,'AI_NOT_CONFIGURED');
  // Student-derived context must not be sent to new providers until the
  // operator has reviewed their data-processing terms and approved routing.
  const approved=new Set((env.AI_APPROVED_PROVIDERS||'groq').split(',').map(s=>s.trim().toLowerCase()));
  const eligible=providers.filter(p=>approved.has(p.name));
  if(!eligible.length)throw operational('No approved AI provider is configured.',503,'AI_NOT_CONFIGURED');
  const budget=Math.min(feature==='questions'?25000:90000,positive(env.AI_TOTAL_TIMEOUT_MS,60000,1000,90000));
  const perCall=feature==='questions'?positive(env.AI_QUESTION_TIMEOUT_MS,12000,500,60000):positive(env.AI_REQUEST_TIMEOUT_MS,15000,500,60000);
  const maxActive=positive(env.AI_PROVIDER_CONCURRENCY,2,1,8);
  const deadline=now()+budget;
  const delays=[];let nonRateFailure=false;let invalidFailure=false;let bestPartial;
  for(const p of eligible){
   const s=getState(p);
   if(s.until>now()){logger.info?.('AI skip '+p.name+' cooldown');if(s.rateLimited)delays.push(Math.ceil((s.until-now())/1000));else nonRateFailure=true;continue;}
   if(s.active>=maxActive){logger.info?.("AI skip "+p.name+" busy");delays.push(3);continue;}
   if(deadline-now()<500){logger.info?.('AI skip '+p.name+' deadline');break;}
   logger.info?.('AI attempt '+p.name+' '+feature);
   call.attempts++;s.active++;
   const start=now();
   let requests=1;
   const event=(outcome,extra={})=>record({feature,provider:p.name,model:String(p.model).slice(0,160),outcome,durationMs:Math.max(0,now()-start),requests,...extra});
   try{
    let result;
    try{result=await send(fetcher,p,bodyFor(p,feature,maxTokens,messages),Math.min(perCall,deadline-now()));}
    catch(e){
     // A strict Groq schema-generation error is not an outage. Try JSON mode
     // once. Cloudflare may reject JSON mode; retry once with prompt-guided
     // JSON. Both paths still require application validation.
     const groqRepair=p.name==='groq'&&e.status===400&&e.providerCode==='json_validate_failed';
     const cloudflareRepair=p.name==='cloudflare'&&e.status===400&&bodyFor(p,feature,maxTokens,messages).response_format;
     if((!groqRepair&&!cloudflareRepair)||deadline-now()<500)throw e;
     requests++;
     result=await send(fetcher,p,bodyFor(p,feature,maxTokens,messages,true),Math.min(perCall,deadline-now()));
    }
    let valid;
    try{valid=validateResult(result,validate);}
    catch(error){
     if(p.name!=='cloudflare'||feature!=='topicHelp'||requests!==1||deadline-now()<500||
        !['validator_rejected','invalid_json','invalid_root'].includes(error.validationReason))throw error;
     requests++;
     const retry=[...messages,{role:'user',content:'Retry the same task. Use exactly the keys "explanation" and "check" with quoted text values. Return JSON only.'}];
     result=await send(fetcher,p,bodyFor(p,feature,maxTokens,retry,true),Math.min(perCall,deadline-now()));
     valid=validateResult(result,validate);
    }
    const usage={inputTokens:safeCount(result?.usage?.prompt_tokens),outputTokens:safeCount(result?.usage?.completion_tokens)};
    await event(valid.verdict===true?"success":"partial",{...usage,accepted:valid.verdict===true?undefined:valid.verdict});
    if(valid.verdict!==true){
     if(!bestPartial||valid.verdict>bestPartial.verdict)bestPartial=valid;
     // Valid partial batches are usable output, not evidence of a provider outage.
     logger.warn?.('AI partial batch',{feature,provider:p.name,model:p.model,accepted:valid.verdict});
     s.failures=0;s.until=0;s.rateLimited=false;
     continue;
    }
    s.failures=0;s.until=0;s.rateLimited=false;
    logger.info?.('AI provider success',{feature,provider:p.name,model:p.model,elapsedMs:now()-start});
    call.outcome='success';
    return valid.result;
   }catch(e){
    const status=e.status??e.statusCode;
    const code=sanitizedCode(e.providerCode)||sanitizedCode(e.code)||'AI_UPSTREAM_FAILURE';
    await event("failure",{httpStatus:Number.isInteger(status)&&status>=100&&status<=599?status:undefined,errorCode:code,validationReason:sanitizedCode(e.validationReason)});
    logger.warn?.('AI provider failure',{feature,provider:p.name,model:p.model,status,code,...(e.validationReason?{validationReason:e.validationReason}:{}),elapsedMs:now()-start});
    if(status===429){const delay=rateLimitError(e).retryAfterSeconds;s.until=now()+(code==="credit_balance_exhausted"?Math.max(300,delay):delay)*1000;s.rateLimited=true;delays.push(delay);}
    else{
     s.rateLimited=false;nonRateFailure=true;invalidFailure ||= e.code==='AI_INVALID_RESPONSE';
     // Validation failures are specific to a prompt/response, not provider health.
     // Do not block other features or the next smaller question batch.
     if(e.code==='AI_INVALID_RESPONSE'||(status===400&&e.providerCode==='json_validate_failed'))continue;
     s.failures++;
     if([401,403,404,402,410].includes(status))s.until=now()+300000;
     else if(s.failures>=2)s.until=now()+30000;
    }
   }finally{s.active--;}
  }
  if(bestPartial){call.outcome='partial';return bestPartial.result;}
  if(!nonRateFailure&&delays.length){const error=operational('AI providers are busy or rate limited. Please retry shortly.',429,'AI_RATE_LIMITED');error.retryAfterSeconds=Math.max(1,Math.min(...delays));throw error;}
  if(invalidFailure)throw operational('AI providers could not produce a valid response. Please retry.',502,'AI_INVALID_RESPONSE');
  throw operational(call.attempts?'AI providers are temporarily unavailable. Please retry.':'AI provider request timed out. Please retry.',503,'AI_PROVIDER_UNAVAILABLE');
 }
 return {complete};
}
const router=createAIRouter({
 recordCall:async row=>{const {recordCall}=await import('./learningData/telemetry.js');recordCall(row);},
 recordEvent:async event=>{const {recordAIEvent}=await import("./learningData/telemetry.js");await recordAIEvent(event);}});
export const completeAI=(feature,maxTokens,messages,validate)=>router.complete(feature,maxTokens,messages,validate);
