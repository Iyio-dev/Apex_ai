import {useRetryDelay} from '../../hooks/useRetryDelay';
import React, {useEffect,useState} from 'react';
import {BrainCircuit,ArrowLeft,ArrowRight} from 'lucide-react';
import {api,errorText} from '../../api';
import {Header} from '../../components/ui/Header';
const limits={goal:300,biggestObstacle:400,currentHabits:400,availableTime:200,preferredSupport:300};

const examples={
 goal:["I want 70% in Friday’s Chemistry test on Solutions and Mole Concept.","I need to improve my Mathematics score from 55% to 75% in four weeks."],
 biggestObstacle:["I mix up moles and molarity when I try dilution questions.","I understand worked examples but struggle to start questions on my own."],
 currentHabits:["Checking my mistakes helps. I lose time copying whole pages of notes.","I use flashcards but rarely test myself without hints."],
 availableTime:["Monday and Wednesday only, 45 minutes each. I have lectures on Tuesday and Thursday.","I can study for 30 minutes on Saturday and Sunday mornings."],
 preferredSupport:["Give me two timed sessions and a quick test with a 7/10 target.","Show me how to correct my mistakes and decide what to practise next."]
};
const followUp={
 start:["Try the new habit on one question without notes.","Mark it and record the first step you missed."],
 stop:["When the habit starts, switch to one closed-book question.","Check the answer and record whether the switch helped."],
 reduce:["Set a timer for the activity you want to shorten.","Use the time saved to redo one missed question."],
 reinforce:["Repeat the method on a harder example without hints.","Compare your result with your last attempt and record one improvement."]
};
const sections=[['start','Start'],['stop','Stop'],['reduce','Reduce'],['reinforce','Reinforce']];
export function Analysis(){
 const [questions,setQuestions]=useState([]);
 const [answers,setAnswers]=useState({});
 const [sessions,setSessions]=useState([]);
 const updateSlot=(index,values)=>setSessions(list=>list.map((slot,i)=>i===index?{...slot,...values}:slot));
 const invalidSlot=sessions.some(slot=>!slot.day||!slot.focus.trim()||!Number.isInteger(slot.minutes)||slot.minutes<15||slot.minutes>240);
 const [step,setStep]=useState(0);
 const [overview,setOverview]=useState(null);
 const [busy,setBusy]=useState(false);
 const [retry,setRetry]=useState(false);
 const [wait,handleRateLimit]=useRetryDelay();
 const [error,setError]=useState('');
 useEffect(()=>{let active=true;Promise.all([api('/academic/overview/context'),api('/academic/overview/latest')]).then(([ctx,last])=>{if(active){setQuestions(ctx.questions);setOverview(last?.overview||null);}}).catch(e=>{if(active)setError(errorText(e));});return()=>{active=false;};},[]);
 const generate=async()=>{if(busy||wait>0)return;setBusy(true);setError('');try{const result=await api('/academic/overview/generate',{method:'POST',body:{...answers,sessions}});setOverview(result.overview);setRetry(false);}catch(e){setError(errorText(e));setRetry(true);handleRateLimit(e);}finally{setBusy(false);}};
 const question=questions[step];
 return <>
  <Header title="AI academic overview" subtitle="Personalized Start, Stop, Reduce and Reinforce guidance grounded in your academic records."/>

  <section className="panel space-y-4">
   <p className="muted">APEX reviews your academic profile, topic progress, assessments and study plans. Answer five questions to add the context that your records cannot show. Your academic context and answers are sent to an approved AI provider (Groq or Cloudflare Workers AI) when you generate an overview. Avoid including sensitive personal details.</p>
   {question&&<div className="space-y-3">
    <p className="font-semibold">Question {step+1} of {questions.length}</p>
    <label htmlFor="overview-answer" className="block font-medium">{question.question}</label>
    <textarea id="overview-answer" className="w-full rounded-lg border p-3 bg-transparent" rows={3} disabled={busy} maxLength={limits[question.id]} value={answers[question.id]||''} onChange={e=>setAnswers(a=>({...a,[question.id]:e.target.value}))}/>
    <p className="muted text-sm">Choose an example to fill the answer, then edit it to fit your situation.</p>
    <div className="grid gap-2 sm:grid-cols-2">{examples[question.id]?.map(example=>
      <button key={example} type="button" disabled={busy} className="btn-secondary text-left whitespace-normal"
        onClick={()=>setAnswers(previous=>({...previous,[question.id]:example}))}>{example}</button>)}</div>
    {question.id==='availableTime' && <fieldset className="space-y-2">
      <legend>Exact study sessions (optional)</legend>
      <p>Enter each session to get a timed routine. These dates and times take priority over your notes.</p>
      {sessions.map((slot,index)=><div key={index} className="flex flex-wrap gap-2">
        <label>Date<input className="field" type="date" value={slot.day} onChange={e=>updateSlot(index,{day:e.target.value})}/></label>
        <label>Minutes<input className="field" type="number" min="15" max="240" value={slot.minutes||''} onChange={e=>updateSlot(index,{minutes:Number(e.target.value)})}/></label>
        <label>Topic or task<input className="field" maxLength={100} value={slot.focus} onChange={e=>updateSlot(index,{focus:e.target.value})}/></label>
        <button className="btn-secondary" onClick={()=>setSessions(sessions.filter((_,i)=>i!==index))}>Remove</button>
      </div>)}
      {sessions.length<14 && <button className="btn-secondary" onClick={()=>setSessions([...sessions,{day:'',minutes:45,focus:''}])}>Add session</button>}
      {invalidSlot && <p role="alert">Enter a date, 15–240 whole minutes and a topic for each session.</p>}
    </fieldset>}
    <div className="flex gap-3 flex-wrap">
     <button className="btn" type="button" disabled={step===0||busy} onClick={()=>setStep(s=>s-1)}><ArrowLeft size={16}/> Back</button>
     {step<questions.length-1?<button className="btn" type="button" disabled={(question.id==='availableTime'&&invalidSlot)||(answers[question.id]||'').trim().length<5} onClick={()=>setStep(s=>s+1)}>Next <ArrowRight size={16}/></button>:<button className="btn" type="button" disabled={busy||wait>0||questions.some(q=>(answers[q.id]||'').trim().length<5)} onClick={generate}><BrainCircuit size={16}/> {busy?'Generating…':wait>0?`Retry in ${wait}s`:retry?'Retry overview':'Generate my overview'}</button>}
    </div>
   </div>}
   {error && <p role="alert" className="workspace-error">{error} {retry && "Your answers are still here."}</p>}
   {busy && <p role="status">Preparing your new overview…</p>}
  </section>
  {overview&&<section className="mt-5 space-y-4" aria-label="Your academic overview">
   {(retry||busy)&&<p className="font-semibold">Last successful overview</p>}
   {!!overview.routine?.length && <section className="panel space-y-3"><h2 className="font-bold">Your timed routine</h2>{overview.routine.map((line,index)=><p key={index}>{line}</p>)}</section>}
   <div className="panel"><h2 className="font-bold mb-2">Your academic picture</h2><p>{overview.summary}</p></div>
   <div className="grid md:grid-cols-2 gap-4">{sections.map(([key,title])=><section className="panel" key={key}><h2 className="font-bold text-lg mb-3">{title}</h2><div className="space-y-4">{(overview[key]||[]).map((item,i)=><article key={i} className="space-y-1"><h3 className="font-semibold">{item.action}</h3><p>{item.reason}</p><strong>Practical steps</strong>
     <ol className="list-decimal pl-5 space-y-1">{[...new Set([item.firstStep,...(item.steps?.length?item.steps:followUp[key])])].map(step=><li key={step}>{step}</li>)}</ol><p className="muted text-sm"><strong>Evidence:</strong> {item.evidence}</p></article>)}</div></section>)}</div>
  </section>}
 </>;
}
