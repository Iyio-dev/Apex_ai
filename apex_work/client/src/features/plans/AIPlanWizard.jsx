import {interviewProfile,plannerPrompts} from "../interview";
import { ApexLoader } from "../../components/ui/ApexLoader";
import React,{useEffect,useState} from "react";
import {BrainCircuit,ChevronRight,ChevronLeft,Sparkles} from "lucide-react";
import {api,errorText} from "../../api";
const goals=["Keep up with lectures","Understand difficult topics","Prepare for a test or examination","Catch up on missed topics","Complete assignments or projects","Stay organized across courses"];
const obstacles=["Don't know where to start","Explanations are difficult","Forget what I learn","Struggle with practice questions","Unpredictable workload","Distractions","Limited materials"];
const situations=["Not started","Attended lectures but don't understand","Understand basics; struggle with questions","Need revision","Not sure"];
const formats=["Flexible academic missions","Weekly checklist","Structured timetable","Deadline-based priorities","Let APEX decide"];
const week=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
export function AIPlanWizard({onCreated}){
 const [context,setContext]=useState(null),[loading,setLoading]=useState(true),[step,setStep]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [form,setForm]=useState({days:7,focusSubjects:[],focusTopicIds:[],minutesPerDay:45,breakDays:[],learningStyle:"short-sessions",goal:"",interestNote:"",academicGoal:"",learningObstacle:[],topicSituation:"",planFormat:"Flexible academic missions",deadlineType:"",deadlineDate:"",availability:"Variable",flexible:true});
 useEffect(()=>{api("/academic/plans/context").then(setContext).catch(e=>setError(errorText(e))).finally(()=>setLoading(false));},[]);
 const {topics:ranked,course,minutes,deadline,budget}=interviewProfile(context||{});
 const templates=[
   {label:"Test preparation",goal:goals[2],format:formats[3]},
   {label:"Catch up on missed lessons",goal:goals[3],format:formats[1]},
   {label:"Understand a difficult topic",goal:goals[1],format:formats[0]}
 ];
 const [suggestedNote,setSuggestedNote]=useState(null);
 function example(template){
   const picks=ranked.filter(topic=>topic.subject===course).slice(0,template.goal===goals[1]?1:2);
   const examDate=template.goal===goals[2]?deadline:"";
   const daysLeft=(Date.parse(examDate)-Date.parse(context.today))/86400000;
   const draft={...form,academicGoal:template.goal,learningObstacle:[],topicSituation:"",
     focusSubjects:picks.length?[course]:[],focusTopicIds:picks.map(t=>t.id),
     planFormat:template.format,deadlineDate:examDate,days:daysLeft>14?30:daysLeft>7?14:7,
     minutesPerDay:minutes,availability:"Variable",breakDays:[],studyDates:undefined,interestNote:""};
   setSuggestedNote(0);
   setForm(draft);
 }
 const change=(k,v)=>setForm(f=>({...f,[k]:v}));
 const toggle=(k,v)=>setForm(f=>({...f,[k]:f[k].includes(v)?f[k].filter(x=>x!==v):[...f[k],v]}));
 const dates=Array.from({length:form.days},(_,index)=>{
   const date=new Date(context?.today ? context.today+"T12:00:00Z" : Date.now());
   date.setUTCDate(date.getUTCDate()+index);
   return date.toISOString().slice(0,10);
 }).filter(date=>{
   const day=new Date(date).getUTCDay();
   return (!form.deadlineDate || date<form.deadlineDate) && !form.breakDays.includes(day)
     && (form.availability!=="Weekends" || day===0 || day===6);
 });
 const selectedDates=dates.filter(date=>!form.studyDates || form.studyDates.includes(date));
 const topics=(context?.topics||[]).filter(t=>!form.focusSubjects.length||form.focusSubjects.includes(t.subject));
 const prompts=plannerPrompts(form,topics);
 const note=suggestedNote===null?form.interestNote:prompts.notes[suggestedNote];
 const topicChoices=ranked.filter(t=>!form.focusSubjects.length||form.focusSubjects.includes(t.subject)).slice(0,3);
 async function submit(){setBusy(true);setError("");try{await api("/academic/plans/ai-generate",{method:"POST",body:{...form,interestNote:note,studyDates:form.studyDates ? selectedDates : undefined}});onCreated?.();setStep(0);}catch(e){setError(errorText(e));}finally{setBusy(false);}}
 const choices=(options,value,onPick,multi=false)=><div className="grid sm:grid-cols-2 gap-2">{options.map(v=><button type="button" key={v} onClick={()=>onPick(v)} className={`${multi?value.includes(v):value===v?"selected":""} ${multi?(value.includes(v)?"btn":"btn-secondary"):(value===v?"btn":"btn-secondary")} text-left`}>{v}</button>)}</div>;
 if(loading)return <ApexLoader message="Preparing your study plan" />;
 return <section className="panel p-5 md:p-7 mb-6 space-y-5" aria-label="Personal study planner">
 <div className="flex gap-3 items-center"><BrainCircuit className="text-sky-600"/><div><p className="text-xs font-bold uppercase text-sky-600">APEX guided academic interview</p><h2 className="font-extrabold text-xl">Let's plan around your real academic work</h2><p className="muted text-sm">Your profile helps us avoid repeating questions.</p></div></div>
 <div className="flex gap-2">{["Your goal","Academic context","Plan preferences"].map((s,i)=><div key={s} className={`flex-1 rounded-xl p-2 text-xs text-center ${i===step?"bg-sky-200 text-sky-900":"bg-sky-50 text-slate-500"}`}>{s}</div>)}</div>
 {context && !context.topics?.length && <div role="alert" className="rounded-xl border border-amber-300 p-3 text-sm"><strong>No matching syllabus topics.</strong> Check the programme and subjects in your academic profile against the Admin syllabus records.<div className="mt-2">Profile: {context.syllabusDiagnostics?.requestedProgramme} / {(context.syllabusDiagnostics?.requestedSubjects || []).join(", ")}</div><div>Database: {(context.syllabusDiagnostics?.availableRecords || []).map(r=>`${r.programme} / ${r.subject} (${r.topics} topics)`).join("; ") || "No syllabus records in the connected database"}</div></div>}
{context&&<p className="muted text-sm">{context.programme||"Your programme"} · {context.topics?.length||0} syllabus topics available {context.weaknesses?.length?`· Known weak areas: ${context.weaknesses.join(", ")}`:""}</p>}
 {error&&<p role="alert" className="text-rose-600">{error}</p>}
 {step===0&&<div className="space-y-4">
 <p className="muted text-sm">Try an editable example using your syllabus. Choosing one replaces your current answers.</p>
 {budget<15 && <p role="alert">Update your weekly study hours in Academic profile to allow at least 15 minutes.</p>}
 <div className="flex flex-wrap gap-2">
   {templates.map(template=><button key={template.goal} type="button" className="btn-secondary whitespace-normal"
     disabled={!context?.topics?.length||budget<15} onClick={()=>example(template)}>
     {template.label} · {course} · {minutes} min
   </button>)}
 </div><h3 className="font-semibold">What would make this study plan a success for you this week?</h3>{choices(goals,form.academicGoal,v=>setForm(f=>({...f,academicGoal:v,deadlineDate:v===f.academicGoal?f.deadlineDate:""})))}<h3 className="font-semibold">{prompts.obstacle}</h3><p className="muted text-xs">Choose any that apply.</p>{choices(obstacles,form.learningObstacle,v=>toggle("learningObstacle",v),true)}</div>}
 {step===1&&<div className="space-y-4"><h3 className="font-semibold">{prompts.topics}</h3><p className="muted text-sm">Select topics in priority order. Leave blank to let APEX use your syllabus, weaknesses, and lecture coverage.</p><div className="flex flex-wrap gap-2">{(context?.subjects||[]).map(s=><button type="button" key={s} className={form.focusSubjects.includes(s)?"btn":"btn-secondary"} onClick={()=>{setForm(f=>({...f,focusSubjects:f.focusSubjects.includes(s)?f.focusSubjects.filter(x=>x!==s):[...f.focusSubjects,s],focusTopicIds:[]}));}}>{s}</button>)}</div><div className="flex gap-2 flex-wrap">{topicChoices.map(topic=>
   <button key={topic.id} type="button" aria-pressed={form.focusTopicIds.includes(topic.id)}
    className="btn-secondary whitespace-normal" onClick={()=>toggle("focusTopicIds",topic.id)}>
    {form.focusTopicIds.includes(topic.id)?"Remove":"Add"} {topic.name}{topic.score?` · ${topic.score.accuracy}% from ${topic.score.answered} answers`:""}
   </button>)}</div>
 <div className="grid sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">{topics.map(t=><label key={t.id} className="apex-topic-card flex gap-2"><input type="checkbox" checked={form.focusTopicIds.includes(t.id)} onChange={()=>toggle("focusTopicIds",t.id)}/><span className="text-sm">{form.focusTopicIds.includes(t.id) && (form.focusTopicIds.indexOf(t.id)+1)+". "}{t.name}<span className="block muted text-xs">{t.subject}{t.weak?" · Weak area":""}{t.covered?" · Covered in lecture":""}{t.practiceEvidence?` · ${t.practiceEvidence.accuracy}% across ${t.practiceEvidence.answered} practice answers`:""}</span></span></label>)}</div><h3 className="font-semibold">{prompts.confidence}</h3>{choices(situations,form.topicSituation,v=>change("topicSituation",v))}
 {(form.academicGoal.includes("test")||form.academicGoal.includes("examination")||form.academicGoal.includes("assignments"))&&<div className="space-y-2"><label className="block font-semibold">{form.academicGoal===goals[4]?"When is the assignment due?":"When is the test? (if known)"}<input className="field mt-1" type="date" min={context?.today} value={form.deadlineDate} onChange={e=>change("deadlineDate",e.target.value)}/></label>
 <div className="flex flex-wrap gap-2">
   {deadline && form.academicGoal===goals[2] && <button type="button" className="btn-secondary" onClick={()=>change("deadlineDate",deadline)}>Use saved exam date · {deadline}</button>}
   {[3,7,14].map(days=><button type="button" className="btn-secondary" key={days} onClick={()=>{
     const date=new Date(context.today+"T12:00:00Z");
     date.setUTCDate(date.getUTCDate()+days);
     setForm(f=>({...f,deadlineDate:date.toISOString().slice(0,10),days:Math.max(days,f.days)}));
   }}>In {days} days</button>)}
 </div></div>}</div>}
 {step===2&&<div className="space-y-4"><h3 className="font-semibold">{prompts.format}</h3>{choices(formats,form.planFormat,v=>change("planFormat",v))}<label className="block font-semibold">When do you usually have uninterrupted study time?<select className="field mt-1" value={form.availability} onChange={e=>change("availability",e.target.value)}>{["Variable","Between lectures","After lectures","Evenings","Early mornings","Weekends"].map(x=><option key={x}>{x}</option>)}</select></label><div className="grid sm:grid-cols-2 gap-3"><label className="block font-semibold">Plan horizon<select className="field mt-1" value={form.days} onChange={e=>change("days",Number(e.target.value))}>{[7,14,30].map(x=><option key={x} value={x}>{x} days</option>)}</select></label><label className="block font-semibold">Optional session length<select className="field mt-1" value={form.minutesPerDay} onChange={e=>change("minutesPerDay",Number(e.target.value))}>{[15,30,45,60,90,120].map(x=><option key={x} value={x}>{x} minutes</option>)}</select></label></div><details><summary className="font-semibold cursor-pointer">Optional days to avoid</summary><div className="flex flex-wrap gap-3 mt-2">{week.map((d,i)=><label key={d} className="flex gap-2"><input type="checkbox" checked={form.breakDays.includes(i)} onChange={()=>toggle("breakDays",i)}/>{d}</label>)}</div></details>
 <fieldset className="space-y-2">
   <legend className="font-semibold">Study dates before your deadline</legend>
   <p className="muted text-sm">Uncheck days you cannot study. Each selected date allows up to {form.minutesPerDay} minutes within your weekly budget.</p>
   <div className="flex flex-wrap gap-3">{dates.map(date=><label key={date}>
     <input type="checkbox" checked={selectedDates.includes(date)} onChange={()=>change("studyDates",selectedDates.includes(date)?selectedDates.filter(d=>d!==date):[...selectedDates,date])}/>
     {" "}{week[new Date(date).getUTCDay()]} {date}
   </label>)}</div>
   <button type="button" className="btn-secondary" onClick={()=>change("studyDates",undefined)}>Select all available dates</button>
   {!selectedDates.length && <p role="alert">Choose a date or adjust the deadline and days to avoid.</p>}
   {form.focusTopicIds.length>selectedDates.length && <p role="status">Only the first {selectedDates.length} topics can fit. Add dates or change your selection order.</p>}
 </fieldset>
 <label className="block font-semibold">Which skills, question types or study methods should each session focus on? (optional)<textarea className="field mt-1" maxLength={500} value={note} onChange={e=>{setSuggestedNote(null);change("interestNote",e.target.value)}} placeholder="Write your own preference or choose an example below."/></label>
 <div className="grid gap-2 lg:grid-cols-3">{prompts.notes.map((text,index)=>
  <button type="button" key={text} disabled={busy} className="btn-secondary whitespace-normal text-left"
   onClick={()=>setSuggestedNote(index)}>{text}</button>)}</div><p className="muted text-sm">APEX uses your answers to prioritize academic work. Flexible missions also appear on your schedule. You can move unfinished work to an available date.</p></div>}
 <div className="flex justify-between gap-3"><button type="button" className="btn-secondary flex gap-2 items-center" disabled={step===0||busy} onClick={()=>setStep(s=>s-1)}><ChevronLeft size={16}/>Back</button>{step<2?<button type="button" className="btn flex gap-2 items-center" disabled={step===0&&!form.academicGoal} onClick={()=>setStep(s=>s+1)}>Continue<ChevronRight size={16}/></button>:<button type="button" className="btn flex gap-2 items-center" disabled={busy||!context||budget<15||!selectedDates.length} onClick={submit}><Sparkles size={16}/>{busy?"Creating your plan…":"Create my plan"}</button>}</div>
 </section>;
}
