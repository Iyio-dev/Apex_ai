import { Link as ProfileLink } from 'react-router-dom';
import { ProfileMessage } from '../../components/ui/ProfileMessage';
import {useInteraction} from '../LearningSharing';
import { QuestionText } from '../../components/ui/QuestionText';
import { SessionChat } from "./SessionChat";
import {useEvidence} from "../evidence/LearningEvidence";
import { ApexLoader } from "../../components/ui/ApexLoader";
import { PracticePanel } from "./PracticePanel";
import { ActivityLog } from "../assessment/ActivityLog";
import { AIPlanWizard } from "./AIPlanWizard";
import React, { createContext, useContext, useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { LayoutDashboard, BookOpen, CalendarDays, ClipboardCheck, ChartNoAxesCombined, UserRound, BrainCircuit, LogOut, Menu, Plus, ArrowRight, CheckCircle2, Clock3, Target, Trash2, RefreshCw } from "lucide-react";
import { api, errorText } from "../../api";
import { useLoad } from "../../hooks/useLoad";
import { Header } from "../../components/ui/Header";
import { Metric } from "../../components/ui/Metric";
import { Notice } from "../../components/ui/Notice";
import { subjects, dateISO, prettyDate, cls } from "../../lib/format";
export function Plans() {
  const {record}=useInteraction('plan');
  const evidence=useEvidence();
  const { data, error, loading, refresh } = useLoad("/academic/plans"),
    [days, setDays] = useState(7),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [err, setErr] = useState(""),
    [editing, setEditing] = useState(""), [customizing,setCustomizing]=useState(""),[draft,setDraft]=useState({});
  const {data:latestScores,refresh:refreshScores}=useLoad("/academic/practice/latest");
  const latestByTopic=new Map((latestScores||[]).map(x=>[String(x.topicId),x]));
  const plans = data?.results || [];
  const run = async (fn) => {
    setBusy(true);
    setErr("");
    setMessage("");
    try {
      await fn();
      setMessage("Changes saved.");
      refresh();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Header
        title="Quick plan"
        subtitle="Build a schedule from your profile."
        action={
          <div className="quick-plan">
            <select
              className="field w-auto" aria-label="Plan duration"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              {[3, 7, 14, 30].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
            <button
              className="btn"
              disabled={busy}
              onClick={() =>
                run(() =>
                  api("/academic/plans/generate", {
                    method: "POST",
                    body: { days },
                  }),
                )
              }
            >
              <Plus size={16} className="mr-2" />
              Create quick plan
            </button>
          </div>
        }
      />
      <Notice error={error || err} success={message} />
      <details className="guided-plan" open={!loading && !plans.length}>
        <summary>Personalize a study plan</summary>
        <AIPlanWizard onCreated={() => { setMessage("Study plan saved."); refresh(); }} />
      </details>
      {loading ? (
        <ApexLoader message="Loading your study plans" />
      ) : plans.length === 0 ? (
        <div className="panel">
          <p className="font-semibold">No study plans yet</p>
          <p className="muted mt-2">
            Choose your subjects in <ProfileLink to="/profile" className="underline font-bold">Academic profile</ProfileLink>, then create your first plan.
          </p>
        </div>
      ) : (
        plans.map((p) => (
          <section key={p._id} className="panel mb-5">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
              <div>
                <h3 className="font-bold text-lg"><QuestionText>{p.name}</QuestionText></h3>
                <p className="muted">
                  {p.activities.length} {p.activities.length===1?"activity":"activities"} · Created{" "}
                  {prettyDate(p.createdAt)}
                </p>
              </div>
              <button
                aria-label={`Delete ${p.name}`} className="btn-secondary text-rose-600"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Delete this study plan?"))
                    run(() =>
                      api("/academic/plans/" + p._id, { method: "DELETE" }),
                    );
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
            {!!p.preferences?.omittedTopics?.length && <p role="status">Outside this plan’s time budget — {p.preferences.omittedTopics.join(", ")}</p>}
            {!!p.preferences?.unusedDates?.length && <p role="status">Unused dates due to weekly limits — {p.preferences.unusedDates.join(", ")}</p>}
            {!!p.activities.length && <PracticePanel planId={p._id} mode="revision" revisionScope="plan"
              label={`Practise this plan · ${p.activities.length} ${p.activities.length===1?"question":"questions"} · 1 per activity`}
              onSubmitted={()=>{refreshScores();evidence.retry()}}/>}
            <details onToggle={e=>{if(e.currentTarget.open)record({kind:'revision'})}}><summary className="cursor-pointer">Review past topics across subjects</summary>
              <PracticePanel planId={p._id} mode="revision" onSubmitted={()=>{refreshScores();evidence.retry()}}/>
            </details>
            <div className="space-y-3">
              {p.activities.map((a) => (
                <div
                  key={a._id}
                  className="study-activity"
                >
                  <div>
                    <p className="font-medium"><QuestionText>{a.title}</QuestionText></p>
                    <p className="muted">
                      {a.subject} · {prettyDate(a.date)} · {a.estimatedMinutes}{" "}
                      min · {a.priority} priority
                    </p>
                  </div>
                  <div className="mt-2 space-y-2">
                    <strong>{a.focusKind||"Study focus"}</strong>
                    <ul className="list-disc pl-5">{(a.assignedFocus||a.personalSubtopics||[]).map(name=><li key={name}><QuestionText>{name}</QuestionText></li>)}</ul>
                    {(a.personalObjectives||[]).length>0&&<div className="text-sm"><strong>Study steps</strong><ul className="list-disc pl-5">{a.personalObjectives.map((x,i)=><li key={i}><QuestionText>{x}</QuestionText></li>)}</ul></div>}<SessionGuidance activity={a} topic={evidence.byId?.get(String(a.topic))} diagnostics={evidence.diagnostics} busy={busy}
                      approve={personalObjectives=>run(()=>api(`/academic/plans/${p._id}/activities/${a._id}`,{method:"PATCH",body:{personalObjectives}}))}/>
                    <SessionChat key={a._id} planId={p._id} activityId={a._id}/>
                    <ActivityObjectives topicId={a.topic}/><PracticePanel planId={p._id} activityId={a._id} topicId={a.topic} latestScore={latestByTopic.get(String(a.topic))} onSubmitted={()=>{refreshScores();evidence.retry()}}/></div>
                  <div className="flex flex-wrap gap-2">
                    {!a.continued && ['scheduled','partial'].includes(a.status) &&
                      <button type="button" className="btn-secondary" disabled={busy}
                        onClick={()=>run(()=>api(`/academic/plans/${p._id}/activities/${a._id}`,{
                          method:'PATCH',body:{studyState:a.studyState==='running'?'paused':'running'}
                        }))}>
                        {a.studyState==='running'?'Pause study':a.studyState==='paused'?'Resume study':'Start study'}
                      </button>}
                    <select
                      aria-label="Activity status"
                      className="field w-auto"
                      value={a.status}
                      disabled={busy||a.continued}
                      onChange={(e) =>
                        run(() =>
                          api(`/academic/plans/${p._id}/activities/${a._id}`, {
                            method: "PATCH",
                            body: { status: e.target.value },
                          }),
                        )
                      }
                    >
                      {["scheduled", "completed", "partial", "skipped"].map(
                        (s) => (
                          <option key={s}>{s}</option>
                        ),
                      )}
                    </select>
                    {a.continued ? <span>Remaining work rescheduled</span> : a.status!=="completed" &&
                      <Recovery key={a.status+a.date} activity={a} planId={p._id} refresh={refresh}/>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
      {data?.pagination?.hasNextPage && (
        <p className="muted">Showing first {plans.length} plans.</p>
      )}
    </>
  );
}

function SessionEditor({activity,onCancel,onSave}){
 const [form,setForm]=useState({title:activity.title,date:dateISO(activity.date),estimatedMinutes:activity.estimatedMinutes,personalSubtopics:activity.personalSubtopics||[],personalObjectives:activity.personalObjectives||[],interestNote:activity.interestNote||""});
 const change=(key,value)=>setForm(f=>({...f,[key]:value}));
 return <div className="w-full apex-topic-card space-y-3" aria-label="Customize study session"><h4 className="font-bold">Personalize this session</h4><label className="block text-sm">Session title<input className="field" value={form.title} onChange={e=>change("title",e.target.value)}/></label><div className="grid sm:grid-cols-2 gap-3"><label className="block text-sm">Study date<input className="field" type="date" value={form.date} onChange={e=>change("date",e.target.value)}/></label><label className="block text-sm">Minutes<input className="field" type="number" min="15" max="240" value={form.estimatedMinutes} onChange={e=>change("estimatedMinutes",Number(e.target.value))}/></label></div><label className="block text-sm">Your subtopics (one per line)<textarea className="field" value={form.personalSubtopics.join("\n")} onChange={e=>change("personalSubtopics",e.target.value.split("\n").filter(Boolean))}/></label><label className="block text-sm">Study steps (one per line)<textarea className="field" value={form.personalObjectives.join("\n")} onChange={e=>change("personalObjectives",e.target.value.split("\n").filter(Boolean))}/></label><label className="block text-sm">Interests and personal notes<textarea className="field" maxLength={500} value={form.interestNote} onChange={e=>change("interestNote",e.target.value)}/></label><p className="muted text-xs">Your edits apply only to this session.</p><div className="flex gap-2"><button className="btn" onClick={()=>onSave(form)}>Save changes</button><button className="btn-secondary" onClick={onCancel}>Cancel</button></div></div>;
}

function ActivityObjectives({topicId}){
 const [topic,setTopic]=useState(null);
 useEffect(()=>{let active=true;api("/academic/syllabuses").then(list=>{if(active)setTopic((list||[]).flatMap(s=>s.topics||[]).find(t=>String(t._id)===String(topicId))||null);}).catch(()=>{});return()=>{active=false};},[topicId]);
 if(!topic)return null;
 return <div className="text-sm space-y-1">{[ ["What you should achieve",topic.objectives],["Skills you should demonstrate",topic.requiredSkills],["Skills tested",topic.questionTypes]].filter(([,items])=>items?.length).map(([label,items])=><div key={label}><strong>{label}</strong><ul className="list-disc pl-5">{items.map((x,i)=><li key={i}><QuestionText>{x}</QuestionText></li>)}</ul></div>)}</div>;
}

function Recovery({activity,planId,refresh}) {
  const [remaining,setRemaining]=useState("");
  const [dates,setDates]=useState(null);
  const [day,setDay]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const partial=activity.status==="partial";
  async function request(save) {
    setBusy(true);
    setError("");
    try {
      const result=await api(`/academic/plans/${planId}/activities/${activity._id}/${save?"reschedule":"available"}`,{
        method:"POST",body:{remaining:partial?Number(remaining):undefined,date:save?day:undefined}
      });
      if(save) refresh();
      else {
        setDates(result.dates);
        setDay(result.dates[0]||"");
      }
    } catch(e) {
      setError(errorText(e));
      setDates(null);
    } finally {setBusy(false);}
  }
  return <details className="space-y-2">
    <summary className="cursor-pointer">{partial?"Carry over remaining work":"Reschedule"}</summary>
    {partial && <label>Minutes left<input className="field" type="number" min="1"
      max={activity.estimatedMinutes-1} value={remaining} disabled={busy}
      onChange={e=>{setRemaining(e.target.value);setDates(null);}}/></label>}
    <button className="btn-secondary" disabled={busy||(partial&&!remaining)} onClick={()=>request(false)}>Find available dates</button>
    {dates?.length===0 && <p role="status">No other date fits this plan in the next 30 days. Check your availability and deadline.</p>}
    {!!dates?.length && <div>
      <label>Move to<select className="field" value={day} disabled={busy} onChange={e=>setDay(e.target.value)}>
        {dates.map(date=><option key={date} value={date}>{prettyDate(date)}</option>)}
      </select></label>
      <button className="btn" disabled={busy} onClick={()=>request(true)}>Confirm move</button>
    </div>}
    {error && <p role="alert"><ProfileMessage message={error} /></p>}
  </details>;
}

function SessionGuidance({activity,topic,diagnostics,approve,busy}){
 if(!topic)return null;
 const done=["completed","partial"].includes(activity.status);
 const missed=topic.byObjective.find(o=>o.correct<o.answered);
 const target=topic.next.action==="revise"?topic.next.objective:
   topic.dueSkills[0]?.objective || missed?.name || topic.next.objective;
 const score=topic.byObjective.find(o=>o.name===target);
 const steps=activity.personalObjectives||[];
 const step=target && ("Review "+target.slice(0,165)+". Try one fresh question and check your reasoning.");
 const suggest=activity.status==="scheduled" && !activity.continued && step && steps.length<30 && !steps.includes(step);
 if(!done&&!suggest)return null;
 return <div className="space-y-2 text-sm">
   {done&&<p>{activity.actualMinutes||0} minutes logged · {topic.independent.answered?topic.independent.correct+"/"+topic.independent.answered+" independent answers across this topic":"No independent topic results yet"}</p>}
   {done&&diagnostics&&<NavLink className="workspace-link" to={"/syllabus/test/"+topic.topicId+"?session=1"}>Optional topic check · up to 3 fresh questions</NavLink>}
   {suggest&&<>
     <p><strong>{score?score.correct+"/"+score.answered+" on this objective":"Untested area"}</strong> · <QuestionText>{step}</QuestionText></p>
     <button type="button" className="btn-secondary" disabled={busy} onClick={()=>approve([...steps,step])}>Add this step to my session</button>
   </>}
 </div>
}
