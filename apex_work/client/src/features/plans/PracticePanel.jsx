import { ProfileMessage } from '../../components/ui/ProfileMessage';
import {useInteraction} from '../LearningSharing';
import React,{useEffect,useRef,useState} from 'react';
import { Link } from 'react-router-dom';
import { QuestionText } from '../../components/ui/QuestionText';
import { useRetryDelay } from '../../hooks/useRetryDelay';
import { api,errorText } from '../../api';
import { PracticeScoreHistory } from './PracticeScoreHistory';
export function PracticePanel({planId,activityId,topicId,latestScore,onSubmitted,mode='objective',revisionScope='history',label}){
 const {once}=useInteraction();
 const [attempt,setAttempt]=useState(null),[answers,setAnswers]=useState({}),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[history,setHistory]=useState(false),[version,setVersion]=useState(0);
 const [wait,handleRateLimit]=useRetryDelay();const active=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;}},[]);
 async function start(){if(busy||wait>0)return;setBusy(true);setError('');try{
  let next=attempt?.generationStatus==='generating'?attempt:await api('/academic/practice/generate',{method:'POST',body:{planId,activityId,mode,revisionScope:mode==='revision'?revisionScope:undefined}});
  if(!active.current)return;setAttempt(next);setResult(null);setAnswers({});
  while(next.generationStatus==='generating'&&active.current){next=await api(`/academic/practice/${next._id}/continue`,{method:'POST'});if(active.current)setAttempt(next);}
 }catch(e){if(active.current){handleRateLimit(e);setError(errorText(e));}}finally{if(active.current)setBusy(false)}}
 async function submit(){if(busy)return;setBusy(true);setError('');try{const r=await api(`/academic/practice/${attempt._id}/submit`,{method:'POST',body:{answers:attempt.questions.map((_,i)=>answers[i])}});setResult(r);setVersion(v=>v+1);setHistory(true);onSubmitted?.();}catch(e){setError(errorText(e));}finally{setBusy(false)}}
 const generating=attempt?.generationStatus==='generating';const coverage=attempt?.coverage;
 return <div className="practice-box space-y-3"><div className="flex gap-2 flex-wrap items-center">{(!attempt||generating)&&<button className="btn-secondary" disabled={busy||wait>0} onClick={start}>{wait>0?`Retry in ${wait}s`:busy?'Preparing assessment…':generating?'Continue preparing questions':mode==='revision'?(label||'Start or resume revision'):'Start or resume topic test'}</button>}<button className="btn-secondary" aria-expanded={history} onClick={()=>setHistory(v=>!v)}>{history?'Hide scores':'Previous scores'}</button></div>
 {latestScore&&<p className="muted text-sm">Latest topic score: <strong>{latestScore.score}/{latestScore.total}</strong> ({latestScore.total?Math.round(latestScore.score/latestScore.total*100):0}%)</p>}
 {mode==='objective'&&!attempt&&<p className="muted text-xs">The number of questions depends on the topic and its difficulty.</p>}
 {error&&<p role="alert" className="workspace-error"><ProfileMessage message={error} /></p>}
 {generating&&<div role="status" className="space-y-2"><strong>{mode==='revision'?'Building your plan revision':'Building your topic assessment'}</strong><p className="muted">{coverage?.covered??0} of {coverage?.total??0} {mode==='revision'?'activities':'syllabus requirements'} covered · {coverage?.questions??0} questions prepared</p><div className="workspace-progress" role="progressbar" aria-label="Syllabus coverage" aria-valuemin={0} aria-valuemax={coverage?.total||1} aria-valuenow={coverage?.covered||0}><span style={{width:`${coverage?.total?100*coverage.covered/coverage.total:0}%`}}/></div><p className="muted text-xs">If you get disconnected, you can resume from the last saved section.</p></div>}
 {attempt&&!generating&&<><p className="font-semibold">{mode==='revision'?(revisionScope==='plan'?'Plan revision':'Past-topic revision'):'Topic test'} · {attempt.questions.length} questions</p>{coverage&&<p className="muted">{coverage.covered}/{coverage.total} {mode==='revision'?'activities':'syllabus requirements'} covered</p>}
 {attempt.questions.map((q,i)=><fieldset key={q._id} className="practice-question space-y-2" disabled={!!result||busy}><legend className="font-medium px-1">{i+1}. <QuestionText>{q.text}</QuestionText></legend>{q.options.map((option,j)=><label key={j} className="practice-choice"><input type="radio" name={`q-${attempt._id}-${i}`} checked={answers[i]===j} onChange={()=>{once({kind:'practice',id:attempt._id});setAnswers(a=>({...a,[i]:j}));}}/><span><QuestionText>{option}</QuestionText></span></label>)}{result&&<div className="review-explanation"><strong>{result.review[i].correct?'Correct':'Incorrect'} · Correct answer: <QuestionText>{q.options[result.review[i].correctIndex]}</QuestionText></strong><p><QuestionText>{result.review[i].explanation}</QuestionText></p></div>}</fieldset>)}
 {result?<><div className="daily-state"><strong>Score: {result.score}/{result.total} ({result.percentage}%)</strong><p>Saved to your assessment history.</p></div><button className="btn-secondary" onClick={start} disabled={busy||wait>0}>{wait>0?`Retry in ${wait}s`:'Try a new test'}</button></>:<button className="btn" onClick={submit} disabled={busy||!attempt.questions.length||Object.keys(answers).length!==attempt.questions.length}>{busy?'Marking…':`Submit all ${attempt.questions.length} answers`}</button>}</>}
 {result?.retests?.map(t=><Link key={t.topicId} className="workspace-link block" to={"/syllabus/test/"+t.topicId}>Retest {t.name}</Link>)}
 {history&&<PracticeScoreHistory key={version} topicId={mode==='objective'?topicId:undefined} planId={mode==='revision'?planId:undefined} mode={mode} compact/>}
 <Link className="workspace-link" to="/assessment?tab=practice">All assessment results</Link></div>;
}
