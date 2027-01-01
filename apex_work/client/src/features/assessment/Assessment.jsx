import { ProfileMessage } from '../../components/ui/ProfileMessage';
import {useInteraction} from '../LearningSharing';
import React,{useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import { Check, X, History, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { QuestionText } from '../../components/ui/QuestionText';
import { toast } from '../../components/ui/ToastHost';
import { ApexLoader } from '../../components/ui/ApexLoader';
import { api,errorText } from '../../api';
import { useLoad } from '../../hooks/useLoad';

import { Notice } from '../../components/ui/Notice';
import { prettyDate } from '../../lib/format';
import { PracticeScoreHistory } from '../plans/PracticeScoreHistory';

export function DailyReview({record}){
  const [mistakesOnly, setMistakesOnly] = useState(false);
  const review = record.review || [];
  const mistakes = review.filter(q => q.correct === false).length;
  const percent = record.total > 0 && Number.isFinite(record.score)
    ? Math.round(record.score * 100 / record.total) : null;
  return <section className="study-sheet" aria-label="Review your answers">
    <p className="muted">{prettyDate(record.day || record.submittedAt)} {record.programme}</p>
    <h2>Assessment results</h2>
    {percent !== null && <>
      <strong className="study-score">{percent}%</strong>
      <p>{record.score} of {record.total} correct</p>
      <progress max="100" value={percent} aria-label="Assessment score" />
    </>}
    {!review.length ? <p className="muted">Only the score is available for this assessment.</p> : <>
      <h3>Review your answers</h3>
      <p className="muted">Select a question to see the explanation.</p>
      {mistakes > 0 && <button className="workspace-link my-3" onClick={() => setMistakesOnly(!mistakesOnly)}>
        {mistakesOnly ? 'Show all answers' : `Review ${mistakes} mistake${mistakes === 1 ? '' : 's'}`}
      </button>}
      {review.map((q, i) => {
        if (mistakesOnly && q.correct !== false) return null;
        return <details key={q.question ?? i} className="study-answer">
          <summary>
            <span className="muted">{String(i + 1).padStart(2, '0')}</span>
            <span>{[q.subject, q.topic].filter(Boolean).join(' · ') || 'Question'}</span>
            {q.correct === true ? <span className="right"><Check size={16}/> Correct</span>
              : q.correct === false ? <span className="wrong"><X size={16}/> Incorrect</span>
              : <span>Not recorded</span>}
            <ChevronDown size={16}/>
          </summary>
          <h4 className="font-semibold my-3"><QuestionText>{q.text}</QuestionText></h4>
          {q.options?.map((option,j) => <div key={j} className={`review-option ${option === q.correctAnswer ? 'correct' : option === q.answer ? 'incorrect' : ''}`}>
            <span>{String.fromCharCode(65+j)}.</span>
            <span className="min-w-0 flex-1"><QuestionText>{option}</QuestionText>
              {option === q.correctAnswer && <small className="block font-bold">Correct answer</small>}
              {option === q.answer && <small className="block font-bold">Your answer</small>}
            </span>
          </div>)}
          <div className="review-explanation"><strong>Explanation</strong>
            <p><QuestionText>{q.explanation || 'No explanation was saved for this question.'}</QuestionText></p>
          </div>
        </details>;
      })}
    </>}
    <Link className="workspace-link mt-5" to="/">Back to dashboard</Link>
  </section>;
}
function DailyHistory({initialDay}){
 const [offset,setOffset]=useState(0),[selected,setSelected]=useState(null),[detail,setDetail]=useState(null),[busy,setBusy]=useState(false),[detailError,setDetailError]=useState('');
 const {data,error,loading,refresh}=useLoad(`/academic/assessments/results?offset=${offset}&limit=10`);
 async function open(day){if(busy)return;if(selected===day){setSelected(null);setDetail(null);return;}setSelected(day);setDetail(null);setDetailError('');setBusy(true);try{setDetail(await api(`/academic/assessments/results/${day}`));}catch(e){setDetailError(errorText(e));}finally{setBusy(false)}}
 useEffect(()=>{if(initialDay)open(initialDay);},[initialDay]);
 return <section className="panel space-y-3"><div className="dashboard-section-title"><div><h3><History className="inline mr-2" size={19}/> Daily assessment archive</h3><p className="muted">Select a date to review your answers.</p></div><button className="btn-secondary" onClick={refresh}>Refresh</button></div><Notice error={error}/>{selected&&!data?.results?.some(r=>r.day===selected)&&<div>{busy?<p className="muted">Loading saved review…</p>:detailError?<p role="alert" className="workspace-error"><ProfileMessage message={detailError} /></p>:detail&&<DailyReview record={detail}/>}</div>}{loading?<p className="muted">Loading history…</p>:!data?.results?.length?<p className="muted">No completed daily assessments yet.</p>:data.results.map(r=><div key={r.id}><div className="score-history-row"><div><strong>{prettyDate(r.day)}</strong><p className="muted">{r.programme && `${r.programme} · `}Score: {r.score}/{r.total}</p></div><button className="btn-secondary" disabled={busy} aria-expanded={selected===r.day} onClick={()=>open(r.day)}>{selected===r.day?'Close review':'Review'} {selected===r.day?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</button></div>{selected===r.day&&(busy?<p className="muted">Loading saved review…</p>:detailError?<p role="alert" className="workspace-error"><ProfileMessage message={detailError} /></p>:detail&&<DailyReview record={detail}/>)}</div>)}{data?.pagination&&<div className="flex gap-2 flex-wrap"><button className="btn-secondary" disabled={busy||loading||offset===0} onClick={()=>{setSelected(null);setDetail(null);setOffset(Math.max(0,offset-10))}}>Previous</button><button className="btn-secondary" disabled={busy||loading||!data.pagination.hasNextPage} onClick={()=>{setSelected(null);setDetail(null);setOffset(offset+10)}}>Next</button></div>}</section>;
}
function Today(){
 const {once}=useInteraction();
 const {data,error,loading,refresh}=useLoad('/academic/assessments/daily');
 const [answers,setAnswers]=useState({}),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const qs=data?.questions||[];
 async function submit(){if(busy)return;setBusy(true);setErr('');try{const r=await api('/academic/assessments/daily',{method:'POST',body:{answers:qs.map(q=>({question:q._id,answer:answers[q._id]}))}});setResult({...r,day:data.day,programme:data.programme,submitted:true});toast('Your assessment has been submitted successfully.');refresh();}catch(e){setErr(errorText(e));if(e.status===409)refresh();}finally{setBusy(false)}}
 const [step, setStep] = useState(0);
 useEffect(() => {
   if (result) window.scrollTo(0, 0);
 }, [result]);
 const index = Math.min(step, qs.length - 1);
 const question = qs[index];
 const last = index === qs.length - 1;
 const heading = React.useRef(null);
 function move(next) {
   setStep(next);
   requestAnimationFrame(() => heading.current?.focus());
 }
 return <div className="space-y-4">
   <Notice error={error || err}/>
   {result || data?.submitted ? <DailyReview record={result || data}/>
     : loading ? <ApexLoader message="Preparing today’s questions…"/>
     : error || !question ? <>
       {!error && <p>No questions available yet.</p>}
       <button className="btn-secondary" onClick={refresh}><RefreshCw size={16}/> Retry daily assessment</button>
     </> : <section className="study-sheet">
       <h2 tabIndex={-1} ref={heading} className="flex justify-between gap-3">
         {question.subject || 'Daily assessment'} <span className="muted text-base shrink-0">{index+1} of {qs.length}</span>
       </h2>
       <progress aria-label="Question progress" max={qs.length} value={index + 1}/>
       <fieldset key={question._id} disabled={busy}>
         <legend><QuestionText>{question.text}</QuestionText></legend>
         {question.options?.map((option,j) => <label key={j} className="study-choice">
           <input type="radio" name={`daily-${question._id}`} checked={answers[question._id] === option}
             onChange={() => {
               once({kind:'daily',day:data.day});
               setAnswers(a => ({...a, [question._id]:option}));
             }}/>
           <strong>{String.fromCharCode(65+j)}</strong>
           <span className="min-w-0"><QuestionText>{option}</QuestionText></span>
         </label>)}
       </fieldset>
       <div className="study-controls">
         {index > 0 && <button disabled={busy} onClick={() => move(index-1)}>Previous</button>}
         <button className="study-action" disabled={busy || !answers[question._id]?.trim() || (last && qs.some(q => !answers[q._id]?.trim()))}
           onClick={() => last ? submit() : move(index+1)}>
           {busy ? 'Marking…' : last ? 'Submit answers' : 'Next question'}
         </button>
       </div>
     </section>}
 </div>;
}
export function Assessment(){const [params,setParams]=useSearchParams();const requested=params.get('tab');const tab=['daily','practice'].includes(requested)?requested:'today';const setTab=key=>setParams(key==='today'?{}:{tab:key});return <div className="assessment-page"><div className="activity-filters mb-4" role="group" aria-label="Assessment views">{[['today','Today'],['daily','History'],['practice','Topic test scores']].map(([key,label])=><button key={key} aria-pressed={tab===key} className={tab===key?'selected':''} onClick={()=>setTab(key)}>{label}</button>)}</div>{tab==='today'?<Today/>:tab==='daily'?<DailyHistory initialDay={params.get('day')}/>:<PracticeScoreHistory/>}</div>}
