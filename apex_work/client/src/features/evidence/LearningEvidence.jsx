import React,{useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {api,errorText} from "../../api";
import {Metric} from "../../components/ui/Metric";

const labels={not_tested:"Not tested",insufficient_evidence:"More evidence needed",needs_practice:"Needs practice",recheck:"Review due",developing:"Developing",demonstrated:"Demonstrated"};
const actions={revise:"Revise",test_untested:"Test an uncovered area",collect_evidence:"Try more questions",delayed_check:"Check again after a few days"};
const sources={daily:"Daily assessment",objective:"Topic practice",revision:"Revision",diagnostic:"Topic test"};
const date=value=>new Date(value).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});

export function useEvidence(){
 const [state,set]=useState({loading:true});
 const [tick,reload]=useState(0);
 useEffect(()=>{
   let alive=true,timer;
   const controller=()=>reload(n=>n+1);
   set({loading:true});
   api("/academic/evidence").then(data=>{
     if(!alive)return;
     const rows=data.topics;
     const now=Date.now();
     const upcoming=rows.map(t=>t.nextReview?.dueAt).filter(at=>at>now);
     if(upcoming.length)timer=setTimeout(controller,Math.max(60000,Math.min(2147483647,Math.min(...upcoming)-now+1000)));
     set({...data,byId:new Map(rows.map(t=>[t.topicId,t])),
       tested:rows.filter(t=>t.independent.answered>0).length,
       demonstrated:rows.filter(t=>t.mastery==="demonstrated").length,
       weak:rows.filter(t=>t.mastery==="needs_practice"),
       due:rows.filter(t=>t.reviewDue).sort((a,b)=>a.nextReview.dueAt-b.nextReview.dueAt)});
   }).catch(e=>{if(alive)set(e.status===404?{legacy:true}:{error:errorText(e)})});

   window.addEventListener("focus",controller);
   window.addEventListener("apex:revision-sync",controller);
   return ()=>{alive=false;clearTimeout(timer);window.removeEventListener("apex:revision-sync",controller);window.removeEventListener("focus",controller)};
 },[tick]);
 return {...state,retry:()=>reload(n=>n+1)};
}

export function EvidenceNotice({e}){
 if(e.loading)return <p role="status" className="muted">Loading learning progress…</p>;
 if(e.error)return <div role="alert" className="workspace-error">Learning progress unavailable. {e.error} <button className="underline" onClick={e.retry}>Retry</button></div>;
 return null;
}

export function EvidenceMetrics({e,stats}){
 if(!e.topics)return <EvidenceNotice e={e}/>;
 return <div className="dashboard-metrics">
 {e.programme==="oau_jupeb"&&<Metric label="Lecturer coverage" value={stats.syllabus.covered+"/"+stats.syllabus.total} detail="Course topics taught"/>}
 <Metric label="Topics assessed" value={e.tested+"/"+e.topics.length} detail="With fresh approved questions"/>
 <Metric label="Demonstrated" value={e.demonstrated} detail="Supported by repeated evidence"/>
 <Metric label="Needs practice" value={e.weak.length} detail="Based on independent answers"/>
 <Metric label="Review due" value={e.due.length} detail="Ready for a retention check"/>
 <Metric label="Study time" value={e.minutes+" min"} detail="Sessions scheduled in the last 7 days"/>
 <Metric label="Latest daily score" value={stats.recentScores?.length?stats.recentScores[0].score+"/"+stats.recentScores[0].total:"—"} detail={stats.recentScores?.[0]?.day||"No recent submissions"}/>
 </div>
}

export function TopicEvidence({topic:t,diagnostics}){
 if(!t)return null;
 const latest=t.latest;
 return <div className="space-y-2 text-sm mt-2 min-w-0 [overflow-wrap:anywhere]">
 <strong>{labels[t.mastery]}{t.reviewDue&&t.mastery!=="recheck"?" · Review due":""}</strong>
 {t.nextReview&&<p className="font-medium">{t.nextReview.stage} · {t.reviewDue?"Due now":"Next review "+date(t.nextReview.dueAt)} · {t.nextReview.objective}</p>}
 {latest&&<>
 <p>{sources[latest.source]} · {latest.correct}/{latest.answered} · {date(latest.at)}</p>
 <p className="muted">Evidence confidence · {t.confidence} · {t.independent.answered} independent answers</p>
 <details><summary className="cursor-pointer font-semibold">Evidence and history</summary>
 <p>{t.coverage.total===null?"Objective coverage unknown":t.coverage.tested+" of "+t.coverage.total+" objectives assessed"}</p>
 <p>{t.attempts} attempts · {t.repeated} repeated answers · {t.unverified} unverified answers</p>
 {t.bySubtopic.map(r=><p key={r.name}>{r.name} · {r.correct}/{r.answered}</p>)}
 {t.history.map((r,i)=><p key={i}>{date(r.at)} · {sources[r.source]} · {r.correct}/{r.answered}</p>)}
 </details>
 <p>{actions[t.next.action]}{t.next.objective?" · "+t.next.objective:""}</p>
 </>}
 <TopicHelp key={t.topicId} topic={t.topicId}/>
 {diagnostics&&<Link className="workspace-link" to={"/syllabus/test/"+t.topicId}>{t.reviewDue?"Review this topic":t.bySource.some(r=>r.name==="diagnostic")?"Retake or review":"Test your understanding"}</Link>}
 </div>
}

export function EvidenceList({e,compact=false}){
 const [filter,setFilter]=useState("all");
 if(!e.topics)return null;
 const priority=[...new Set([...e.due,...e.weak])];
 const rows=compact?priority.slice(0,3):filter==="weak"?e.weak:filter==="due"?e.due:filter==="new"?e.topics.filter(t=>!t.answered):e.topics;
 if(compact&&!rows.length)return null;
 return <section className="panel space-y-3">
 <div className="flex flex-wrap gap-2 justify-between items-center"><h3 className="font-bold text-lg">{compact?"What to revisit":"Topic progress"}</h3>
 {!compact&&<select className="field w-auto" aria-label="Filter topics" value={filter} onChange={event=>setFilter(event.target.value)}>
 <option value="all">All topics</option><option value="weak">Needs practice</option><option value="due">Review due</option><option value="new">Not tested</option></select>}</div>
 {!rows.length&&<p className="muted">No topics in this group.</p>}
 {rows.map(t=><article key={t.topicId} className="py-2"><h4 className="font-semibold">{t.subject} · {t.name}</h4><TopicEvidence topic={t} diagnostics={e.diagnostics}/></article>)}
 </section>
}

export function TopicHelp({topic,activity}){
 const key=activity?'apex:help:'+activity._id+':'+topic:null;
 const [thread,setThread]=useState(()=>{
   try{return key?JSON.parse(sessionStorage.getItem(key))||[]:[]}catch{return []}
 });
 const [question,setQuestion]=useState("");
 const [reply,setReply]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 async function ask(mode){
   if(busy)return;
   setBusy(true);setError("");setReply(null);
   try{
     const context=activity?[activity.title,...(activity.assignedFocus||activity.personalSubtopics||[]),...(activity.personalObjectives||[])].join(" · ").slice(0,400):"";
     const previous=thread.at(-1);
     const result=await api("/academic/evidence/help",{method:"POST",body:{topic,mode,question,
       ...(key?{activityContext:context,previous:previous?[previous.question,previous.explanation,previous.check].join(" ").slice(0,1500):""}:{})}});
     if(key){
       const next=[...thread,{...result,question:question.trim()|| (mode==="focus"?"Explain my next step":"Explain the basics")}].slice(-6);
       setThread(next);
       try{sessionStorage.setItem(key,JSON.stringify(next))}catch{}
     }else setReply(result);
     setQuestion("");
   }
   catch(e){setError(errorText(e))}
   finally{setBusy(false)}
 }
 return <details className="space-y-2">
  <summary className="cursor-pointer font-semibold">{key?"Ask APEX about this activity":"Ask about this topic"}</summary>
  {key&&<p className="muted">Your activity details and last exchange are included. This tab keeps up to six exchanges.</p>}
  {thread.map((turn,i)=><div key={i} className="space-y-1 whitespace-pre-wrap break-words"><strong>{turn.question}</strong><p>{turn.explanation}</p><p>Try it yourself · {turn.check}</p></div>)}
  <p className="muted">Your question and topic go to an AI provider. Focused help also shares your objective and score summary. Leave out personal details.</p>
  <textarea disabled={busy} className="field w-full" maxLength={400} aria-label="Topic question" placeholder="What would you like explained? (optional)" value={question} onChange={e=>setQuestion(e.target.value)}/>
  <div className="flex gap-2 flex-wrap">
   <button type="button" className="btn-secondary" disabled={busy} onClick={()=>ask("focus")}>Focus on my next step</button>
   <button type="button" className="btn-secondary" disabled={busy} onClick={()=>ask("beginning")}>Start from the beginning</button>
  </div>
  {busy&&<p role="status">Preparing an explanation…</p>}
  {error&&<p role="alert">{error}</p>}
  {reply&&<div className="whitespace-pre-wrap"><p>{reply.explanation}</p><strong>Try it yourself · ungraded</strong><p>{reply.check}</p></div>}
 </details>
}
