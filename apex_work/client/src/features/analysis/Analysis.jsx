import { ProfileMessage } from '../../components/ui/ProfileMessage';
import {ChatRating} from '../LearningSharing';
import { QuestionText } from '../../components/ui/QuestionText';
import {overviewPrompts} from "../interview";
import {useRetryDelay} from '../../hooks/useRetryDelay';
import React, {useEffect,useState} from 'react';
import {BrainCircuit,ArrowLeft,ArrowRight} from 'lucide-react';
import {api,errorText} from '../../api';
import {Header} from '../../components/ui/Header';
const limits={goal:300,biggestObstacle:400,currentHabits:400,availableTime:200,preferredSupport:300};

const followUp={
 start:["Try the new habit on one question without notes.","Mark it and record the first step you missed."],
 stop:["When the habit starts, switch to one closed-book question.","Check the answer and record whether the switch helped."],
 reduce:["Set a timer for the activity you want to shorten.","Use the time saved to redo one missed question."],
 reinforce:["Repeat the method on a harder example without hints.","Compare your result with your last attempt and record one improvement."]
};
const sections=[['start','Start'],['stop','Stop'],['reduce','Reduce'],['reinforce','Reinforce']];
export function Analysis(){
 const [interview,setInterview]=useState(null);
 const questions=interview?.questions||[];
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
 useEffect(()=>{let active=true;Promise.all([api('/academic/overview/context'),api('/academic/overview/latest')]).then(([ctx,last])=>{if(active){setInterview(ctx);setOverview(last?.overview?{...last.overview,createdAt:last.createdAt}:null);}}).catch(e=>{if(active)setError(errorText(e));});return()=>{active=false;};},[]);
 const generate=async()=>{if(busy||wait>0)return;setBusy(true);setError('');try{const result=await api('/academic/overview/generate',{method:'POST',body:{...answers,sessions}});setOverview({...result.overview,createdAt:result.createdAt,feedbackId:result.feedbackId});setRetry(false);}catch(e){setError(errorText(e));setRetry(true);handleRateLimit(e);}finally{setBusy(false);}};
 const question=questions[step];
 const prompt=question && overviewPrompts(interview,step===0?{}:answers)[question.id];
 return <>
  <Header title="Your study check-in" subtitle="Answer five questions about your study habits."/>

  <section className="panel space-y-4">
   <p className="muted text-sm">To prepare your overview, APEX sends your academic records and answers to an AI provider. Leave out private details.</p>
   {question&&<div className="space-y-3">
    <div className="overview-progress" aria-live="polite">
      Question {step+1} of {questions.length}
      <progress aria-label="Check-in progress" value={step+1} max={questions.length}/>
    </div>
    <label htmlFor="overview-answer" className="block font-medium"><QuestionText>{prompt?.question || question.question}</QuestionText></label>
    <textarea id="overview-answer" className="w-full rounded-lg border p-3 bg-transparent" rows={3} disabled={busy} maxLength={limits[question.id]} value={answers[question.id]||''} onChange={e=>setAnswers(a=>({...a,[question.id]:e.target.value}))}/>
    <p className="muted text-sm">Choose an example or write your own answer.</p>
    <div className="grid gap-2 lg:grid-cols-3">{[...(prompt?.options || []), "I don't know"].map(example=>
      <button key={example} type="button" disabled={busy} className="btn-secondary overview-choice" aria-pressed={answers[question.id]===example}
        onClick={()=>setAnswers(previous=>({...previous,[question.id]:example}))}><QuestionText>{example}</QuestionText></button>)}</div>
    {question.id==='availableTime' && <fieldset className="space-y-2">
      <legend>Study times (optional)</legend>
      <p>Dates and times you enter here take priority over your notes.</p>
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
     <button className="btn-secondary" type="button" disabled={step===0||busy} onClick={()=>setStep(s=>s-1)}><ArrowLeft size={16}/> Back</button>
     {step<questions.length-1?<button className="btn" type="button" disabled={(question.id==='availableTime'&&invalidSlot)||(answers[question.id]||'').trim().length<5} onClick={()=>setStep(s=>s+1)}>Next <ArrowRight size={16}/></button>:<button className="btn" type="button" disabled={busy||wait>0||questions.some(q=>(answers[q.id]||'').trim().length<5)} onClick={generate}><BrainCircuit size={16}/> {busy?'Generating…':wait>0?`Retry in ${wait}s`:retry?'Retry overview':'Generate my overview'}</button>}
    </div>
   </div>}
   {error && <p role="alert" className="workspace-error"><ProfileMessage message={error} /> {retry && "Your answers are still here."}</p>}
   {busy && <p role="status">Preparing your new overview…</p>}
  </section>
  {overview&&<section className="mt-5 space-y-4" aria-label="Your academic overview">
   {overview.createdAt&&<p className="muted">Advice saved {new Date(overview.createdAt).toLocaleString("en-GB")}</p>}
   {(retry||busy)&&<p className="font-semibold">Previous overview</p>}
   {!!overview.routine?.length && <section className="panel space-y-3"><h2 className="font-bold">Your timed routine</h2>{overview.routine.map((line,index)=><p key={index}>{line}</p>)}</section>}
   <div className="panel"><h2 className="font-bold mb-2">Study summary</h2><p><QuestionText>{overview.summary}</QuestionText></p></div>
   <div className="grid md:grid-cols-2 gap-4">{sections.map(([key,title])=><section className="panel" key={key}><h2 className="font-bold text-lg mb-3">{title}</h2><div className="space-y-4">{(overview[key]||[]).map((item,i)=><article key={i} className="space-y-1"><h3 className="font-semibold"><QuestionText>{item.action}</QuestionText></h3><p><QuestionText>{item.reason}</QuestionText></p><strong>What to try</strong>
     <ol className="list-decimal pl-5 space-y-1">{[...new Set([item.firstStep,...(item.steps?.length?item.steps:followUp[key])])].map(step=><li key={step}><QuestionText>{step}</QuestionText></li>)}</ol><p className="muted text-sm"><strong>Evidence:</strong> <QuestionText>{item.evidence}</QuestionText></p></article>)}</div></section>)}</div>
   <ChatRating key={overview.feedbackId} response={overview.feedbackId}/>
  </section>}
 </>;
}
