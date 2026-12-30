import {Lines,Trends,Activity,Bars,Delta,TrafficTrend} from './Trends';
import React,{useEffect,useMemo,useState} from 'react';
import {NavLink} from 'react-router-dom';
import {Activity as Pulse,Clock,Database,ChartNoAxesCombined,ClipboardList,BrainCircuit,CheckCircle2,RefreshCw,Download,Plus,Search,X,ArrowLeft,ChevronLeft,ChevronRight} from 'lucide-react';
import {api,errorText} from '../../api';
import {useAuth} from '../../context/AuthContext';
import {subjects} from '../../lib/format';
import {useLoad} from '../../hooks/useLoad';
import {QuestionText} from '../../components/ui/QuestionText';
import {ApexLoader} from '../../components/ui/ApexLoader';
import {toast} from '../../components/ui/ToastHost';
const ROOT='/admin/learning-data';
const PAGE=20;
const labels={topicHelp:'Topic help',groq:'Groq',openai:'OpenAI',cloudflare:'Cloudflare',cohere:'Cohere',xai:'xAI',daily:'Daily assessment',objective:'Topic assessment',revision:'Revision',manual:'Manual',pending:'Pending review',approved:'Approved',rejected:'Rejected',ready:'Ready',submitted:'Submitted',generating:'Generating',cancelled:'Cancelled',correct:'Correct',incorrect:'Incorrect',unanswered:'Unanswered',success:'Validated',partial:'Partial batch',failure:'Failed',unrated:'Unrated',easy:'Easy',medium:'Medium',hard:'Hard',questions:'Questions',plan:'Study plan',overview:'AI overview',analysis:'AI analysis'};
const label=x=>labels[x]||x||'—';
const number=n=>Number.isFinite(n)?n.toLocaleString():'—';
const date=v=>v?new Date(v).toLocaleString():'—';
const percent=(a,b)=>b?`${Math.round(a/b*1000)/10}%`:'—';
const optionsFor=values=>values.map(value=>({value,label:label(value)}));
const queryString=object=>new URLSearchParams(Object.entries(object).filter(([,value])=>value!==''&&value!==undefined&&value!==null)).toString();
function Field({label:caption,children}){return <label className="data-field"><span>{caption}</span>{children}</label>}
function Filter({label:caption,name,values,form,setForm}){return <Field label={caption}><select className="field" value={form[name]||''} onChange={e=>setForm(f=>({...f,[name]:e.target.value}))}><option value="">All {caption.toLowerCase()}</option>{optionsFor(values).map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></Field>}
function Metric({title,value,note}){return <div className="panel data-metric"><span className="muted">{title}</span><strong>{value}</strong><small className="muted">{note}</small></div>}
function Tag({value}){return <span className={`data-tag data-tag-${value}`}>{label(value)}</span>}
function Table({headers,rows,empty='No records match this selection.'}){return <div className="data-table-wrap"><table className="data-table"><thead><tr>{headers.map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>{rows.length?rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>):<tr><td colSpan={headers.length} className="muted">{empty}</td></tr>}</tbody></table></div>}
function Pager({pagination,offset,setOffset,busy}){if(!pagination)return null;return <div className="data-pagination"><span className="muted">{pagination.total?`${number(offset+1)}–${number(Math.min(offset+PAGE,pagination.total))} of ${number(pagination.total)}`:'0 records'}</span><div className="flex gap-2"><button className="data-secondary" disabled={busy||offset===0} onClick={()=>setOffset(Math.max(0,offset-PAGE))}><ChevronLeft size={16}/>Previous</button><button className="data-secondary" disabled={busy||!pagination.hasNextPage||offset>=100000} onClick={()=>setOffset(offset+PAGE)}>Next<ChevronRight size={16}/></button></div></div>}
const defaultCurated={text:'',options:['','','',''],correctIndex:0,explanation:'',objective:''};
function Editor({row,manual,onClose,onSaved}){
 const base=row?.review||row;
 const original=row?.review?.curated||row?.curated||row;
 const [form,setForm]=useState(()=>({status:base?.status||row?.reviewStatus||'pending',difficulty:base?.difficulty||'unrated',tags:(base?.tags||[]).join(', '),notes:base?.notes||'',curated:original?.text?{text:original.text,options:Array.from({length:4},(_,i)=>original.options?.[i]||''),correctIndex:Number.isInteger(original.correctIndex)?original.correctIndex:0,explanation:original.explanation||'',objective:original.objective||''}:{...defaultCurated,options:[...defaultCurated.options]},privacyConfirmed:false,subject:'',topicId:''}));
 const [syllabuses,setSyllabuses]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!manual)return;let active=true;api('/academic/admin/syllabuses').then(data=>{if(active)setSyllabuses(data||[])}).catch(e=>{if(active)setError(errorText(e))});return()=>{active=false}},[manual]);
 const set=(key,value)=>setForm(f=>({...f,[key]:value}));
 const updateQuestion=(key,value)=>setForm(f=>({...f,curated:{...f.curated,[key]:value}}));
 const save=async e=>{e.preventDefault();setBusy(true);setError('');try{
   const {status,difficulty,tags,notes,curated,privacyConfirmed,subject,topicId}=form;
   const approved=manual||status==='approved';
   const complete=curated.text.trim().length>=8&&curated.options.every(x=>x.trim())&&curated.explanation.trim();
   const body={difficulty,tags:[...new Set(tags.split(',').map(s=>s.trim()).filter(Boolean))],notes,privacyConfirmed,...(approved||complete?{curated}:{})};
   if(manual)await api(`${ROOT}/dataset`,{method:'POST',body:{...body,subject,topicId}});
   else await api(`${ROOT}/reviews/${encodeURIComponent(row.key)}`,{method:'PUT',body:{...body,status}});
   toast(manual?'Manual example added.':'Review saved.','success');onSaved();
  }catch(e){setError(errorText(e))}finally{setBusy(false)}};
 const allowedApproval=manual||!row?.state||['ready','submitted'].includes(row.state);
 return <section className="panel data-editor" aria-label={manual?'Add manual example':'Review question'}><div className="data-section-header"><div><h2 className="heading">{manual?'Add a dataset example':'Review and curate question'}</h2><p className="muted">{manual?'Create a verified example tied to the existing syllabus.':'Original assessment content and student scores will not be changed.'}</p></div><button type="button" aria-label="Close editor" className="data-secondary" disabled={busy} onClick={onClose}><X size={18}/></button></div>
 {error&&<p role="alert" className="data-error">{error}</p>}
 <form className="space-y-4" onSubmit={save}>
 {manual?<div className="data-filter-grid"><Field label="Subject"><select className="field" required value={form.subject} onChange={e=>setForm(f=>({...f,subject:e.target.value,topicId:''}))}><option value="">Select subject</option>{[...new Set(syllabuses.map(s=>s.subject))].sort().map(s=><option key={s}>{s}</option>)}</select></Field><Field label="Syllabus topic"><select className="field" required value={form.topicId} onChange={e=>set('topicId',e.target.value)}><option value="">Select topic</option>{syllabuses.filter(s=>s.subject===form.subject).flatMap(s=>(s.topics||[]).map(t=><option key={t._id} value={t._id}>{s.programmeLabel || s.programme} · {t.name}</option>))}</select></Field></div>:<p className="muted">{row.subject} · {row.topicName} · {label(row.source)}</p>}
 <Field label="Question text"><textarea className="field" rows="3" maxLength={4000} value={form.curated.text} onChange={e=>updateQuestion('text',e.target.value)}/></Field>
 <fieldset className="space-y-2"><legend className="font-semibold text-sm">Answer options · select the correct answer</legend>{form.curated.options.map((option,i)=><label className="data-option-editor" key={i}><input type="radio" name="correct-option" checked={form.curated.correctIndex===i} onChange={()=>updateQuestion('correctIndex',i)}/><span>{String.fromCharCode(65+i)}</span><input className="field" aria-label={`Option ${String.fromCharCode(65+i)}`} maxLength={1500} value={option} onChange={e=>updateQuestion('options',form.curated.options.map((old,j)=>i===j?e.target.value:old))}/></label>)}</fieldset>
 <Field label="Explanation / worked solution"><textarea className="field" rows="4" maxLength={6000} value={form.curated.explanation} onChange={e=>updateQuestion('explanation',e.target.value)}/></Field>
 <Field label="Learning objective"><input className="field" maxLength={1000} value={form.curated.objective} onChange={e=>updateQuestion('objective',e.target.value)}/></Field>
 <div className="data-filter-grid">{!manual&&<Field label="Review status"><select className="field" value={form.status} onChange={e=>set('status',e.target.value)}>{['pending','approved','rejected'].map(s=><option key={s} value={s} disabled={s==='approved'&&!allowedApproval}>{label(s)}</option>)}</select></Field>}<Field label="Difficulty"><select className="field" value={form.difficulty} onChange={e=>set('difficulty',e.target.value)}>{['unrated','easy','medium','hard'].map(s=><option key={s} value={s}>{label(s)}</option>)}</select></Field></div>
 <Field label="Tags (comma separated, up to 12)"><input className="field" maxLength={720} value={form.tags} onChange={e=>set('tags',e.target.value)} placeholder="algebra, examination, multi-step"/></Field>
 <Field label="Private editorial notes (not exported)"><textarea className="field" rows="2" maxLength={1500} value={form.notes} onChange={e=>set('notes',e.target.value)}/></Field>
 {(manual||form.status==='approved')&&<label className="data-confirm"><input type="checkbox" checked={form.privacyConfirmed} onChange={e=>set('privacyConfirmed',e.target.checked)} required/><span>I checked the academic accuracy, answer, syllabus alignment, rights to reuse the material, and confirmed that this example contains no personal student information.</span></label>}
 <div className="flex flex-wrap gap-2 justify-end"><button type="button" className="data-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn" disabled={busy||(manual||form.status==='approved')&&!form.privacyConfirmed}>{busy?'Saving…':manual?'Add approved example':'Save review'}</button></div>
 </form></section>
}
function QuestionCard({row,onReview,onPromote,dataset=false}){
 const q=dataset?row.curated:row;
 return <article className="panel data-question-card"><div className="data-section-header"><div><p className="data-eyebrow">{row.programme && `${row.programme} · `}{row.subject} · {row.topicName}</p><div className="flex flex-wrap gap-2 mt-2"><Tag value={row.source}/><Tag value={dataset?row.status:row.reviewStatus}/>{!dataset&&<><Tag value={row.state}/><Tag value={row.outcome}/></>}{row.difficulty&&<Tag value={row.difficulty}/>}</div></div><span className="muted text-xs">{date(dataset?row.reviewedAt:row.createdAt)}</span></div>
 <div className="font-semibold data-question-text"><QuestionText>{q.text}</QuestionText></div>
 <div className="grid gap-2 sm:grid-cols-2">{(q.options||[]).map((option,i)=><div key={i} className={`data-answer ${i===q.correctIndex?'data-answer-correct':''}`}><span className="font-semibold">{String.fromCharCode(65+i)}.</span> <QuestionText>{option}</QuestionText>{i===q.correctIndex&&<small>Correct key</small>}{!dataset&&row.selectedIndex===i&&<small>Selected answer</small>}</div>)}</div>
 <details className="data-details"><summary>Explanation and learning objective</summary><p className="mt-2"><QuestionText>{q.explanation||'No explanation stored.'}</QuestionText></p>{q.objective&&<p className="muted mt-2">Objective: <QuestionText>{q.objective}</QuestionText></p>}</details>
 {(row.review?.tags||row.tags||[]).length>0&&<p className="muted text-sm">Tags: {(row.review?.tags||row.tags).join(', ')}</p>}
 <div className="flex flex-wrap gap-2"><button className="data-secondary" onClick={()=>onReview(row)}>{dataset?'Edit curated copy':'Review question'}</button>{(dataset?row.status==='approved':row.reviewStatus==='approved')&&<button className="data-secondary" onClick={()=>onPromote(row)}>Add approved copy to bank</button>}</div>
 </article>
}
function Summary({data}){
 if(!data)return null;
 const approved=data.reviewCounts.find(r=>r._id==='approved')?.count||0;
 const requests=data.aiGroups.reduce((n,g)=>n+g.requests,0);
 return <div className="space-y-5"><div className="data-metrics-grid"><Metric title="Stored generated questions" value={number(data.questions)} note="Includes saved partial batches"/><Metric title="Answered question records" value={number(data.answered)} note={`${number(data.correct)} correct`}/><Metric title="Observed accuracy" value={data.accuracy===null?'—':`${data.accuracy}%`} note="Correct / answered"/><Metric title="Approved examples" value={number(approved)} note="Reviewed dataset, including manual"/><Metric title="Provider HTTP requests" value={number(requests)} note="Recorded after installation; up to 90 days"/><Metric title="Study plans" value={number(data.plans.reduce((s,p)=>s+p.plans,0))} note="AI, rule-based and manual"/><Metric title="AI overviews / analyses" value={`${number(data.overviews)} / ${number(data.analyses)}`} note="Analysis history starts with this update"/><Metric title="Current progress records" value={number(data.progress)} note={`${number(data.bank)} current question-bank entries`}/></div>
 <section className="panel"><div className="data-section-header"><div><h2 className="heading">Topic performance</h2><p className="muted">Top 100 topic groups by number of answered questions. Accuracy is observed practice performance, not a verified difficulty score.</p></div></div><Table headers={['Programme','Subject','Topic','Questions','Answered','Accuracy']} rows={data.topicRows.map(r=>[r.programme||'Unknown',r._id.subject,r._id.topic,number(r.questions),number(r.answered),percent(r.correct,r.answered)])}/></section>
 <section className="panel"><h2 className="heading mb-3">Assessment sources</h2><Table headers={['Source','Generated','Answered','Correct','Accuracy']} rows={['daily','objective','revision'].map(s=>{const groups=data.questionGroups.filter(g=>g._id.source===s),n=groups.reduce((a,g)=>a+g.count,0),answered=groups.filter(g=>g._id.outcome!=='unanswered').reduce((a,g)=>a+g.count,0),correct=groups.filter(g=>g._id.outcome==='correct').reduce((a,g)=>a+g.count,0);return [label(s),number(n),number(answered),number(correct),percent(correct,answered)]})}/></section>
 <section className="panel"><h2 className="heading mb-3">Study-plan learning activity</h2><Table headers={['Plan source','Plans','Sessions','Completed','Logged minutes']} rows={data.plans.map(p=>[p._id||'Unknown',number(p.plans),number(p.sessions),number(p.completed),number(p.minutes)])}/><p className="muted text-sm mt-3">{number(data.activities)} student activity events recorded during the selected period.</p></section>
 <section className="panel"><h2 className="heading mb-3">Current subject combinations</h2><Table headers={['Subjects per profile','Profiles']} rows={data.profileGroups.map(g=>[String(g._id),number(g.count)])}/></section>
 <section className="panel"><h2 className="heading mb-3">AI provider performance</h2><Table headers={['Provider','Feature','Outcome','Requests','Avg latency','Reported input / output tokens']} rows={data.aiGroups.map(g=>[g._id.provider,label(g._id.feature),<Tag value={g._id.outcome}/>,number(g.requests),`${Math.round(g.avgDurationMs)} ms`,`${number(g.inputTokens)} / ${number(g.outputTokens)}`])}/></section></div>
}
function exportPage(rows){
 // Export only reviewed academic content, not student responses or editorial notes.
 const payload=rows.map(r=>JSON.stringify({subject:r.subject,topic:r.topicName,difficulty:r.difficulty,tags:r.tags,question:r.curated.text,options:r.curated.options,correctIndex:r.curated.correctIndex,explanation:r.curated.explanation,objective:r.curated.objective||''})).join('\n')+'\n';
 const url=URL.createObjectURL(new Blob([payload],{type:'application/x-ndjson'}));
 const a=document.createElement('a');a.href=url;a.download='APEX reviewed dataset.jsonl';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function LearningData(){
 const {data:programmes}=useLoad('/academic/programmes');
 const availableSubjects=[...new Set([...subjects,...(programmes||[]).flatMap(programme=>programme.subjects)])].sort();
 const {user}=useAuth();
 const [tab,setTab]=useState(()=>{
   const view=new URLSearchParams(location.search).get('tab');
   return ['usage','ai-events','system-health'].includes(view)?view:'growth';
 }),[form,setForm]=useState({}),[filters,setFilters]=useState({}),[offset,setOffset]=useState(0),[version,setVersion]=useState(0),[data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[editor,setEditor]=useState(null),[manual,setManual]=useState(false),[promoting,setPromoting]=useState(false);
 const admin=user?.role==='admin';
 const path=useMemo(()=>["growth","usage","learning","outcomes","system-health"].includes(tab)?ROOT+"/"+tab:`${ROOT}/${tab==='summary'?'summary':tab==='questions'?'questions':tab==='dataset'?'dataset':'ai-events'}?${queryString({...filters,...(tab==='summary'?{}:{offset,limit:PAGE})})}`,[tab,filters,offset]);
 useEffect(()=>{if(!admin)return;let active=true;setLoading(true);setError('');setData(null);api(path).then(result=>{if(active)setData(result)}).catch(e=>{if(active)setError(errorText(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[path,version,admin]);
 const changeTab=next=>{
   const url=new URL(location.href);
   if(['usage','ai-events','system-health'].includes(next))url.searchParams.set('tab',next);
   else url.searchParams.delete('tab');
   history.replaceState(history.state,'',url);
   setTab(next);setForm({});setFilters({});setOffset(0);setEditor(null);setManual(false);setData(null);};
 const refresh=()=>setVersion(v=>v+1);
 const saved=()=>{setEditor(null);setManual(false);refresh()};
 const promote=async row=>{if(promoting)return;if(!window.confirm('Add this approved copy to the existing question bank? Original assessment records will not change.'))return;setPromoting(true);try{await api(`${ROOT}/dataset/${encodeURIComponent(row.key)}/promote`,{method:'POST'});toast('Bank copy available. Check its status under Import & review.','success')}catch(e){toast(errorText(e),'error')}finally{setPromoting(false)}};
 if(!admin)return <section className="panel"><h2 className="heading">Administrator access required</h2><p className="muted">Sign in with an administrator account to view learning data.</p><NavLink className="data-secondary mt-4" to="/admin">Back to content admin</NavLink></section>;
 const rows=data?.results||[];
 return <div className="space-y-5 learning-data"><div className="data-section-header"><div><NavLink to="/admin" className="data-back"><ArrowLeft size={15}/>Content admin</NavLink><p className="data-eyebrow mt-3">APEX · ADMIN</p><h1 className="text-3xl font-bold mt-1">Learning data</h1><p className="muted mt-1">Student activity and learning outcomes</p></div><button className="data-secondary" onClick={refresh} disabled={loading}><RefreshCw size={17}/>Refresh</button></div>
 <div className="data-tabs" role="group" aria-label="Data engine views">{[['growth','Growth',ChartNoAxesCombined],['usage','Visits & logins',Clock],['learning','Study activity',ClipboardList],['outcomes','Learning outcomes',ChartNoAxesCombined],['summary','Overview',ChartNoAxesCombined],['questions','Question explorer',ClipboardList],['dataset','Reviewed dataset',Database],['ai-events','AI requests',BrainCircuit],['system-health','System health',Pulse]].map(([id,title,Icon])=><button key={id} aria-pressed={tab===id} className={tab===id?'selected':''} onClick={()=>id!==tab&&changeTab(id)}><Icon size={17}/>{title}</button>)}</div>
 {tab==='ai-events'&&<Reliability key={version}/>}
 {tab!=='growth'&&tab!=='usage'&&tab!=='learning'&&tab!=='outcomes'&&tab!=='system-health'&&<form className="panel data-filters" onSubmit={e=>{e.preventDefault();setOffset(0);setFilters({...form,search:form.search?.trim()||undefined});setEditor(null);setManual(false)}}><div className="data-filter-grid">
 {(tab==='questions'||tab==='dataset')&&<><Field label="Search"><input className="field" placeholder="Question, topic or tag" maxLength={120} value={form.search||''} onChange={e=>setForm(f=>({...f,search:e.target.value}))}/></Field><Filter label="Subject" name="subject" values={availableSubjects} form={form} setForm={setForm}/><Filter label="Source" name="source" values={tab==='dataset'?['daily','objective','revision','manual']:['daily','objective','revision']} form={form} setForm={setForm}/><Filter label="Difficulty" name="difficulty" values={tab==='dataset'?['easy','medium','hard']:['unrated','easy','medium','hard']} form={form} setForm={setForm}/></>}
 {tab==='dataset'&&<Field label="Review status"><select className="field" value={form.status||'approved'} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option value="approved">Approved only</option><option value="pending">Pending copies</option><option value="rejected">Rejected copies</option><option value="all">All curated copies</option></select></Field>}
 {tab==='questions'&&<><Filter label="Review status" name="review" values={['pending','approved','rejected']} form={form} setForm={setForm}/><Filter label="Assessment status" name="state" values={['ready','submitted','generating','cancelled']} form={form} setForm={setForm}/><Filter label="Outcome" name="outcome" values={['correct','incorrect','unanswered']} form={form} setForm={setForm}/></>}
 {tab==='ai-events'&&<><Filter label="Provider" name="provider" values={['groq','cloudflare','openai','xai','cohere']} form={form} setForm={setForm}/><Filter label="Feature" name="feature" values={['analysis','overview','plan','questions','topicHelp']} form={form} setForm={setForm}/><Filter label="Outcome" name="outcome" values={['success','partial','failure']} form={form} setForm={setForm}/></>}
 {tab!=='dataset'&&<><Field label="From (UTC)"><input className="field" type="date" value={form.from||''} onChange={e=>setForm(f=>({...f,from:e.target.value}))}/></Field><Field label="To (UTC)"><input className="field" type="date" value={form.to||''} onChange={e=>setForm(f=>({...f,to:e.target.value}))}/></Field></>}
 </div><div className="flex gap-2 mt-3"><button className="btn" disabled={loading}><Search size={16}/>Apply filters</button><button type="button" className="data-secondary" onClick={()=>{setForm({});setFilters({});setOffset(0);setEditor(null);setManual(false)}}>Clear</button></div></form>}
 {tab==='summary'&&<p className="muted text-sm">Date filters use record creation dates, except reviews use review dates; profiles, progress and the existing bank are current totals.</p>}
 {tab==='questions'&&<p className="muted text-sm">Every saved generated question appears as an occurrence, including historical and unfinished assessments. No student names, accounts or raw prompts are shown.</p>}
 {tab==='dataset'&&<div className="panel"><div className="data-section-header"><div><h2 className="heading">Curated training examples</h2><p className="muted">Review, edit or revoke curated copies. Only approved examples can be exported. Export contains the question, options, answer index, solution, topic and labels. Approval does not train an AI model or alter student records.</p></div><div className="flex flex-wrap gap-2"><button className="data-secondary" onClick={()=>{setManual(true);setEditor(null)}}><Plus size={16}/>Add example</button><button className="data-secondary" disabled={loading||!rows.some(r=>r.status==='approved'&&r.privacyConfirmed)} onClick={()=>exportPage(rows.filter(r=>r.status==='approved'&&r.privacyConfirmed))}><Download size={16}/>Export approved on page</button></div></div></div>}
 {tab==='ai-events'&&<p className="muted text-sm">Operational metadata is retained for 90 days. Logs exclude prompts, responses, credentials and student IDs. Token counts may be missing.</p>}
 {editor&&<Editor key={editor.key} row={editor} onClose={()=>setEditor(null)} onSaved={saved}/>}{manual&&<Editor key="manual" manual onClose={()=>setManual(false)} onSaved={saved}/>}
 {error&&<div className="panel data-error" role="alert">{error} <button className="data-secondary ml-2" onClick={refresh}>Retry</button></div>}
 {loading?<ApexLoader message="Loading learning data"/>:data&&tab==='system-health'?<SystemHealth data={data}/>:data&&tab==='outcomes'?<Outcomes data={data}/>:data&&tab==='learning'?<Learning data={data}/>:data&&tab==='usage'?<Usage data={data}/>:data&&tab==='growth'?<Growth key={version} data={data}/>:data&&tab==='summary'?<Summary data={data}/>:data&&tab==='ai-events'?<section className="panel"><Table headers={['Time','Provider / model','Feature','Outcome','HTTP requests','Duration','Reported tokens','Diagnostic']} rows={rows.map(r=>[date(r.createdAt),<span>{r.provider}<small className="block muted">{r.model}</small></span>,label(r.feature),<Tag value={r.outcome}/>,number(r.requests),`${r.durationMs} ms`,`${number(r.inputTokens)} / ${number(r.outputTokens)}`,r.errorCode||r.validationReason||'—'])}/><Pager {...{pagination:data.pagination,offset,setOffset,busy:loading}}/></section>:data&&<div className="space-y-3">{!rows.length&&<div className="panel muted">No results match these filters.</div>}{rows.map(r=><QuestionCard key={r.key} row={r} dataset={tab==='dataset'} onReview={row=>{setEditor(row);setManual(false);window.scrollTo({top:0,behavior:'smooth'})}} onPromote={promote}/>)}<Pager {...{pagination:data.pagination,offset,setOffset,busy:loading}}/></div>}
 </div>
}

function Growth({data}) {
  const {registered,profiles,active,submissions,activationProxy:a,weeklyRetention}=data;
  const returned = point => [number(point.returned),number(point.eligible),percent(point.returned,point.eligible)];
  if (!data.trend) return <div className="panel">The growth report is being updated. Refresh in a moment.</div>;
  const {trend,comparison:c,sessions}=data;
  const week=trend.slice(7,14);
  return <div className="space-y-5">
    {data.weeks&&data.yesterday?<Trends data={data}/>:<p>Updating charts…</p>}
    <RetentionDetails/>
    <Activity/>
    <section className="panel space-y-3">
      <h2 className="heading">New students · {week[0].date} to {week[6].date}</h2>
      <Bars items={[[ 'Joined',c.newcomers],['Have a valid profile now',c.withProfile],['Submitted by the end of the week',c.submitted]]}/>
    </section>
    <section className="panel space-y-2">
      <h2 className="heading">Study sessions in saved plans</h2>
      <Bars items={[[ 'Completed',sessions.completed],['Partly done',sessions.partial],['Skipped',sessions.skipped],['Scheduled',sessions.scheduled]]}/>
      <p className="muted text-sm">All saved plans, including future sessions. We don’t yet know when each session was completed.</p>
    </section>
    <details className="space-y-4">
      <summary className="cursor-pointer font-semibold">More details about retention and all-time totals</summary>
      <p>{data.weeklyMeaningfulLearners} students submitted three or more assessments on at least two different days since Monday ({data.weekStart}).</p>
    <div className="data-metrics-grid">
      <Metric title="Registered students" value={number(registered)} note={number(data.newLast7Days)+' new in 7 days'}/>
      <Metric title="Valid profiles" value={number(profiles)} note={percent(profiles,registered)+' of registered students'}/>
      <Metric title="Active today" value={number(active.daily)} note="Since Lagos midnight"/>
      <Metric title="Active in 7 days" value={number(active.weekly)} note="Including today"/>
      <Metric title="Active in 30 days" value={number(active.monthly)} note="Including today"/>
      <Metric title="Daily submissions" value={number(submissions.daily)} note="All saved daily assessments submitted"/>
      <Metric title="Practice submissions" value={number(submissions.practice)} note="All submitted practice and revision attempts"/>
    </div>
    <section className="panel space-y-3">
      <h2 className="heading">Activation and return visits</h2>
      <p className="muted text-sm">Estimated activation requires a valid profile today and a submission on days 0–6 after registration. Retention requires a submission on the exact day shown. Only students whose full measurement window has passed are eligible. A dash means nobody qualifies yet.</p>
      <Table headers={['Measure','Students','Eligible','Rate']} rows={[
        ['Estimated activation',number(a.activated),number(a.eligible),percent(a.activated,a.eligible)],
        ...data.retention.map(p=>['Day '+p.day+' retention',...returned(p)])
      ]}/>
      <h3 className="font-semibold">Return during the following week</h3>
      <p className="muted text-sm">Registration weeks from the last eight weeks with at least five students and a complete follow-up week.</p>
      <Table headers={['Week starting','Returned','Eligible','Rate']} rows={weeklyRetention.map(p=>[p.weekStart,...returned(p)])} empty="No registration weeks qualify yet."/>
    </section>
    <section className="panel text-sm space-y-2">
      <h2 className="heading">Data coverage</h2>
      <p>Earliest saved registration {data.firstRegistration||'—'} · Earliest submission {data.firstSubmission||'—'}</p>
      {data.limitations.map(line=><p className="muted" key={line}>{line}</p>)}
    </section>
    </details>
  </div>;
}

function Usage({data}){
  const {days,totals:t,hours,breakdowns,traffic}=data;
  const current=traffic?.days.at(-1);
  const recorded=traffic?.days.filter(d=>d.students!=null).reverse()||[];
  const today=days.at(-1);
  const first=days.find(d=>Object.keys(d).length>1);
  const [expanded,setExpanded]=useState(false);
  const rows=days.filter(d=>first && d.day>=first.day).slice(expanded?-28:-7).reverse();
  const short=date=>new Date(date+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Africa/Lagos'});
  const hour=h=>String(h).padStart(2,'0')+':00';
  const events=key=>t[key]?.events||0;
  return <div className="space-y-5">
    <section className="panel space-y-2">
      <p className="data-eyebrow">Today · {short(today.day)} · Lagos time</p>
      <h2 className="heading">Visits &amp; logins</h2>
      {current?<>
        <TrafficTrend days={traffic.days}/>
        <p className="muted text-sm">Page loads count visible opens and refreshes by signed-out visitors and students. Signed-in staff are excluded. They do not measure unique people. Blocked requests and older apps can be missed. Returning with a saved session does not count as a new login.</p>
        <p className="text-sm">Counts started {new Date(traffic.startedAt).toLocaleString('en-GB',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'})} Lagos time. The first day is partial.</p>
        {traffic.dropped>0&&<p role="alert">Some counter updates failed since the last restart.</p>}
        <details><summary className="cursor-pointer">Daily totals · up to 28 days</summary>
        <Table headers={['Day','Page loads','Student logins','Staff logins']} rows={recorded.map(d=>[short(d.day)+(d.partial?' *':''),d.loads,d.students,d.staff])}/>
        </details>
      </>:<p role="alert">Daily counters unavailable. Refresh to retry.</p>}
    </section>
    <section className="panel space-y-2">
      <h2 className="heading">Optional sharing · today</h2>
      {data.coverage&&<p><strong>{data.coverage.sharing} of {data.coverage.students}</strong> student accounts currently share activity.</p>}
      <p>{today.visit||0} shared landing-page visits · {today.download||0} shared download clicks</p>
      <p className="muted text-sm">A new visit starts after 30 minutes away. Public visits use a separate browser choice. Only students who share activity appear in the workspace and hourly figures.</p>
      {!first&&<p>No shared activity recorded in 28 days.</p>}
      {!!data.droppedSinceRestart && <p role="alert">Some counts may be incomplete. This server dropped {data.droppedSinceRestart} events since restarting.</p>}
    </section>
    {first && <>
      {data.coverage?.sharing!==0&&<div className="data-metrics-grid">
        <Metric title="Shared workspace opens" value={today.opened||0} note="Distinct students"/>
        <Metric title="Students sharing logins" value={today.signedIn||0} note={(today.login||0)+' successful sign-ins'}/>
        <Metric title="Workspace visits" value={today.workspace||0} note="Another visit starts after 30 minutes away"/>
      </div>}
      <section className="panel space-y-3">
        <h2 className="heading">Daily activity · shared only</h2>
        <Table headers={['Date','Public visits','Students who opened','Students who signed in','Sign-ins','Workspace visits']} rows={rows.map(d=>[short(d.day),d.visit||0,d.opened||0,d.signedIn||0,d.login||0,d.workspace||0])}/>
        {first.day<days[21].day&&<button className="data-secondary" onClick={()=>setExpanded(!expanded)}>{expanded?'Show last week':'Show up to 28 days'}</button>}
      </section>
      <section className="panel space-y-3">
        <h2 className="heading">When do students who share activity sign in?</h2>
        <Bars items={hours.map(h=>[hour(h.hour)+' · logins',h.logins])}/>
        <p className="muted text-sm">Last 28 days, grouped by hour in Lagos. Each hour needs five different students to appear.</p>
        <Table headers={['Hour starting','Students','Sign-ins']} rows={hours.map(h=>[hour(h.hour),h.students,h.logins])} empty="No hour has enough students to show yet."/>
      </section>
      <section className="panel space-y-3">
        <h2 className="heading">Shared activity over 28 days</h2>
        <p>{t.workspace?.repeat||0} of {t.workspace?.students||0} students opened the workspace more than once. Multiple visits can happen on one day.</p>
        <Table headers={['Action','Students','Times']} rows={Object.entries({registered:'Legacy shared signups',login:'Signed in',logout:'Signed out',workspace:'Opened workspace',profile:'Created profile',edit:'Edited profile'}).map(([key,name])=>[name,t[key]?.students||0,events(key)])}/>
      </section>
      <section className="panel space-y-3">
        <h2 className="heading">Shared visits over 28 days</h2>
        <p>{events('visit')} public visits · {events('download')} visits with an Android download click</p>
        <p className="muted text-sm">Public visits use a separate browser choice. Clicks cannot confirm installs. Only groups with at least five events appear. Signup sources cover older opt-in records only. Growth shows all registrations.</p>
        <Table headers={['Group','Label','Action','Count']} rows={breakdowns.map(x=>[x.field,x.name,x.kind==='visit'?'Visits':'Legacy signups',x.events])} empty="No groups have enough events yet."/>
      </section>
    </>}
  </div>;
}

const featureNames={
  daily:'Daily assessment',practice:'Study practice',revision:'Revision',topic:'Topic tests',
  plan:'Study plans',session:'Study sessions',overview:'AI overview',chat:'Session chat',
  help:'Topic help',syllabus:'Syllabus',progress:'Progress',history:'Past assessments',reminder:'Revision reminders'
};
function Learning({data}){
  const {rows,due,attempts}=data;
  const sessions=rows.find(r=>r.feature==='session').actions;
  const dueTotal=Object.values(due).reduce((a,b)=>a+b,0);
  const total=key=>attempts.reduce((n,row)=>n+row[key],0);
  const used=rows.filter(r=>Object.keys(r.actions).length);
  const ai=used.filter(r=>['chat','help','overview'].includes(r.feature));
  return <div className="space-y-5">
    <section className="panel space-y-2">
      <p className="data-eyebrow">Last 28 days · Lagos time · From {data.from}</p>
      <h2 className="heading">What did students finish?</h2>
      <p className="muted text-sm">Only students who enabled Learning statistics appear here. Growth includes saved submissions from all student accounts.</p>
      {!!data.droppedSinceRestart&&<p role="alert">Optional activity tracking missed some events. Totals may be incomplete.</p>}
      {!data.first?<p>No shared learning events yet. Students can choose to share in Academic profile.</p>:
        <p>First shared activity in this period was on {data.first}. Today is still in progress.</p>}
    </section>
    {(data.first||dueTotal>0)&&<>
      <div className="data-metrics-grid">
        <Metric title="Assessments submitted" value={total('submitted')} note="Each attempt counts once"/>
        <Metric title="Still unfinished" value={total('unfinished')} note={'Of '+total('mature')+' started at least 24 hours ago'}/>
        <Metric title="Sessions marked complete" value={sessions.completed||0} note="First completion per session"/>
      </div>
      <section className="panel space-y-3">
        <h2 className="heading">Where did students stop?</h2>
        <Table headers={['Assessment','Started','Submitted','Still unfinished after 24h']} rows={attempts.map(a=>[featureNames[a.feature],a.started,a.submitted,a.unfinished+' of '+a.mature])} empty="No starts or submissions recorded yet."/>
        <p className="text-sm muted">A first answer starts an attempt. Late submissions clear unfinished attempts. A submission can appear without a recorded start if the student began earlier or the first signal was missed.</p>
      </section>
      <section className="panel space-y-2">
        <h2 className="heading">Study sessions due before today</h2>
        <p>{due.completed||0} of {dueTotal} marked complete · {due.partial||0} partly done · {due.skipped||0} skipped · {due.scheduled||0} still scheduled</p>
        <p className="muted text-sm">Based on current dates and statuses in saved plans since sharing began, within this period. Today and future dates are excluded. {sessions.rescheduled||0} rescheduling actions recorded.</p>
      </section>
      <section className="panel space-y-3">
        <h2 className="heading">Students using each tool</h2>
        <Bars items={used.filter(r=>r.students).sort((a,b)=>b.students-a.students).map(r=>[featureNames[r.feature],r.students])}/>
        <Table headers={['Tool','Students','Used on 2+ days']} rows={used.map(r=>[featureNames[r.feature],r.students,r.repeat])}/>
        <p className="muted text-sm">Loading questions, automatic scheduling and failed requests alone don’t count as use.</p>
      </section>
      {!!ai.length&&<section className="panel space-y-3">
        <h2 className="heading">Did AI requests work?</h2>
        <Table headers={['Tool','Requests','Delivered','Failed','Helpful','Unhelpful']} rows={ai.map(({feature,actions:a})=>[featureNames[feature],a.requested||0,a.delivered||0,a.failed||0,a.helpful||0,a.unhelpful||0])}/>
        <p className="muted text-sm">Votes are optional. Each AI response can receive one vote.</p>
      </section>}
      <details className="panel space-y-3">
        <summary className="cursor-pointer font-semibold">All recorded actions and errors</summary>
        <Table headers={['Tool','Action','Count']} rows={used.flatMap(r=>Object.entries(r.actions).map(([k,n])=>[featureNames[r.feature],k==='submissionFailed'?'Submission failed':k==='failed'?'Request failed':k,n]))}/>
      </details>
    </>}
  </div>;
}

function RetentionDetails(){
  const [open,setOpen]=useState(false);
  const [days,setDays]=useState(7);
  const [events,setEvents]=useState(false);
  const [report,setReport]=useState(null);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!open)return;
    let active=true;
    setError('');
    api(ROOT+'/'+(events?'event-groups':'retention')+'?days='+days)
      .then(value=>{if(active)setReport({value,days,events});})
      .catch(e=>{if(active)setError(errorText(e));});
    return ()=>{active=false;};
  },[days,events,open,retry]);
  const ready=report?.days===days&&report.events===events;
  return <section className="panel space-y-4">
    <button type="button" className="data-secondary" aria-expanded={open} onClick={()=>{setOpen(!open);setReport(null);}}>
      {open?'Hide details':'Retention and signup details'}
    </button>
    {open&&<>
      <div className="data-tabs" aria-label="Report period" role="group">
        {[7,28].map(n=><button key={n} aria-pressed={days===n} className={days===n?'selected':''} onClick={()=>setDays(n)}>{n} full days</button>)}
        <button className="underline" onClick={()=>setEvents(!events)}>{events?'Back to retention':'See grouped events'}</button>
      </div>
      {error?<p role="alert">{error} <button className="underline" onClick={()=>setRetry(retry+1)}>Retry</button></p>:
        !ready?<p role="status">Loading details…</p>:events?<EventGroups data={report.value}/>:<ReturnBreakdown data={report.value}/>}
    </>}
  </section>;
}
function ReturnBreakdown({data}){
  const {current:c,prior,days,funnel:f,weeks}=data;
  const duration=f.medianMinutes;
  const median=duration===null?'—':duration<60?duration+' min':duration<1440?(duration/60).toFixed(1)+' hours':(duration/1440).toFixed(1)+' days';
  const when=period=>period.from+' to '+period.to;
  return <>
    <h2 className="heading">Who came back to practise?</h2>
    <p className="text-sm muted">{when(c)} compared with {when(prior)} · Lagos time</p>
    <p>{c.previous?<><strong>{c.returned} of {c.previous} came back ({percent(c.returned,c.previous)}).</strong> {c.missed} did not submit again in the latest {days} days.</>:'No one submitted in the earlier period, so there is no return rate yet.'}</p>
    {c.previous>0&&c.previous<10&&<p className="muted text-sm">Fewer than ten students were in the earlier group. One student can change this rate substantially.</p>}
    <Table headers={['Students who submitted in the latest period','Count']} rows={[
      ['Also submitted in the previous period',c.returned],['Returned after a gap',c.back],
      ['First recorded submission by a recent signup',c.first],['Earlier history uncertain',c.unknown]
    ]}/>
    <p className="muted text-sm">Counts use saved daily and practice assessments. Students with an older account and no earlier saved attempts stay unclassified. A gap in submissions does not prove that someone stopped studying.</p>
    <h2 className="heading">Where did new students stop?</h2>
    <p>Registrations from {when(f)}. Each student had seven full days from signup. {f.waiting} more registrations are still within their first week as of the last midnight.</p>
    <Bars items={[[ 'Joined',f.joined],['Completed setup',f.profile],['Then submitted',f.submitted]]}/>
    <Table headers={['First seven days','Students']} rows={[
      ['Joined',f.joined],['Saved a valid profile in sequence',f.profile],['Then submitted an assessment',f.submitted],
      ['No profile recorded in time',f.noProfile],['Profile saved but no submission in time',f.noSubmission],['Could not verify the order',f.unknown]
    ]}/>
    <p>Median time from signup to submission among {f.submitted} finishers · <strong>{median}</strong></p>
    {f.estimated>0&&<p className="muted text-sm">For {f.estimated} older profiles we estimated the first valid save from the profile creation time and current subject selection.</p>}
    <details><summary className="cursor-pointer font-semibold">Weekly returns over four weeks</summary>
      <p className="text-sm muted">Each row compares seven days with the seven immediately before them.</p>
      <Table headers={['Week ending','Earlier students','Returned','Rate']} rows={weeks.map(w=>[w.to,w.previous,w.returned,percent(w.returned,w.previous)])}/>
    </details>
  </>;
}
function EventGroups({data}){
  const programmes={general_jupeb:'JUPEB',oau_jupeb:'OAU JUPEB',jamb_waec:'JAMB / WAEC'};
  const outcome=a=>['failed','submissionFailed'].includes(a)?'Failed':['completed','submitted','delivered','saved','recovered','ready'].includes(a)?'Success':'Activity';
  return <>
    <h2 className="heading">Grouped activity · {data.from} to {data.to}</h2>
    <p className="muted text-sm">Only groups with at least five different students who opted in appear. Programme comes from saved attempts when available. Other groups remain unknown.</p>
    <Table headers={['Date','Tool','Action','Outcome','Programme','Students','Events']} rows={data.events.map(x=>[x.day,featureNames[x.feature],x.action==='submissionFailed'?'Submission failed':x.action,outcome(x.action),programmes[x.programme]||'Unknown',x.students,x.events])} empty="No daily groups qualify yet."/>
    {data.more&&<p>Showing the latest 100 groups.</p>}
    <h3 className="font-semibold">Signup sources</h3>
    <p className="text-sm muted">Only earlier signups with explicit sharing appear here. New registrations no longer collect source labels.</p>
    <Table headers={['Source','Campaign','Platform','Students']} rows={data.registrations.map(x=>[x.source,x.campaign,x.platform,x.students])} empty="No signup groups qualify yet."/>
  </>;
}

function Outcomes({data}){
  const {scores:s,exclusions:x,topics,matched,participants}=data;
  const points=n=>(n>0?'+':'')+n;
  return <div className="space-y-5">
    <section className="panel space-y-2">
      <p className="data-eyebrow">Follow-up tests · {data.from} to {data.through} · Lagos</p>
      <h2 className="heading">Did students score higher on fresh questions?</h2>
      <p><strong>{matched} of {participants}</strong> students who opted in had enough comparable results.</p>
      {s?<p>{s.higher} scored higher · {s.same} stayed level · {s.lower} scored lower</p>:
        <p>Scores appear once five students qualify. Students can opt in under Academic profile → Group score comparisons.</p>}
      <p className="muted text-sm">Students who volunteer and return for another test may differ from other students. Score changes alone cannot establish that APEX caused an improvement.</p>
    </section>
    {s&&<section className="panel"><Bars max={100} unit="%" items={[['First score',s.before],['Later score',s.after]]}/></section>}
    {s&&<div className="data-metrics-grid">
      <Metric title="First score" value={s.before+'%'} note="Average for matched students"/>
      <Metric title="Later score" value={s.after+'%'} note="Same students, at least 72 hours later"/>
      <div className="panel space-y-2"><p className="muted">Change</p><Delta value={s.change} base={0} points/></div>
    </div>}
    <section className="panel space-y-3">
      <h2 className="heading">Scores by topic</h2>
      <Table headers={['Topic','Students','First','Later','Change (points)','Reached 60% after starting below it']} rows={topics.map(t=>[
        t.subject+' · '+t.name,t.students,t.before+'%',t.after+'%',points(t.change),t.recovery?t.recovery.recovered+' of '+t.recovery.eligible:'—'
      ])} empty="No topic has five students with enough matched questions yet."/>
      <p className="muted text-sm">A dash means fewer than five students began below 60% on that topic. The threshold helps identify topics for review. It is not an exam pass mark.</p>
    </section>
    <section className="panel space-y-3">
      <h2 className="heading">Why were {participants-matched} students left out?</h2>
      <Table headers={['Reason','Students']} rows={[
        ['No academic profile',x.noProfile],['No eligible verified questions',x.noVerified],
        ['No matching follow-up after 72 hours',x.noFollowup],['Fewer than three matched pairs per topic',x.tooFew]
      ]}/>
      <details><summary className="cursor-pointer font-semibold">How scores are compared</summary>
        <p className="muted text-sm mt-2">We check saved daily assessments, practice and topic tests against the approved bank for each student’s current programme and subjects. The first eligible day for each skill sets the baseline within the past 90 complete days. Later questions must match the topic, subtopic, objective, difficulty and thinking skill. We exclude known repeats, flagged assistance and unverifiable items. Each topic needs three pairs. Each eligible topic counts equally for a student, and each student counts equally in the average.</p>
      </details>
    </section>
  </div>;
}

function Reliability(){
  const {data,loading,error,refresh}=useLoad(ROOT+'/reliability');
  if(loading)return <p role="status">Loading AI results…</p>;
  if(error||!data)return <p role="alert">AI totals unavailable. <button className="underline" onClick={refresh}>Retry</button></p>;
  const {totals:t,features,providers,days}=data;
  const seconds=n=>n<1000?Math.round(n)+' ms':(n/1000).toFixed(1)+' s';
  return <>
    <section className="panel space-y-3">
      <p className="data-eyebrow">{data.from} to {data.through} · Lagos time · Today so far</p>
      <h2 className="heading">How often did AI return a complete result?</h2>
      {t?<>
        <div className="trend-header">
          <strong className="text-3xl">{percent(t.success,t.total)}</strong>
          <span>{number(t.success)} of {number(t.total)} recorded calls</span>
        </div>
        <Bars items={[[ 'Complete',t.success],['Partial question batch',t.partial],['Failed',t.failure]]} max={t.total}/>
        <p>{t.backup?<><strong>{t.recovered} of {t.backup}</strong> calls that tried another provider got a complete result.</>:'No calls tried a second provider.'} {t.noAttempt>0&&<>{t.noAttempt} failed before a provider could be tried.</>}</p>
        <h3 className="font-semibold">Daily completion rate</h3>
        <Lines title="AI completion rate" percent rows={days.map(d=>({
          date:d.date,value:d.total?100*d.success/d.total:null,detail:d.total?d.success+' of '+d.total+' complete':'No recorded calls'
        }))}/>
        <p className="text-sm muted">Each AI call counts once, including retries. One student action can trigger several calls. A complete result passed validation. This does not measure answer accuracy or delivery to a student.</p>
        <p>Median response time · <strong>{seconds(t.times[0])}</strong>. About 95% finished within <strong>{seconds(t.times[1])}</strong>, including retries and failures.</p>
        <Table headers={['Feature','Calls','Complete','Partial','Failed']} rows={features.map(f=>[label(f._id),f.total,f.success,f.partial,f.failure])}/>
      </>:<p>No final results recorded in this period. Older provider attempts cannot tell us how a call ended.</p>}
      {data.missed>0&&<p role="alert">{data.missed} call records missed since this server restarted.</p>}
    </section>
    <section className="panel space-y-3">
      <h2 className="heading">Provider attempts</h2>
      <p className="muted text-sm">Each provider tried counts separately. A provider can retry once within an attempt. These logs include older attempts without a final call record.</p>
      <Table headers={['Provider','Attempts','HTTP requests','Complete','Partial','Failed','Rate limited','Invalid output','Median time','Reported tokens']} rows={providers.map(p=>[
        label(p._id),p.total,p.requests,p.success,p.partial,p.failure,p.limited,p.invalid,seconds(p.times[0]),
        p.measured?number(p.tokens)+' ('+p.measured+' of '+p.total+' attempts)':'Unavailable'
      ])} empty="No provider attempts recorded in this period."/>
      <p className="text-sm muted">Rate limits and invalid output describe the last response of each attempt. Token totals include only responses reporting both input and output. Actual cost is unavailable.</p>
    </section>
    <h2 className="heading">Attempt history</h2>
    <p className="text-sm muted">Filters below apply only to the history. The charts above always cover the latest seven calendar days.</p>
  </>;
}

function SystemHealth({data}){
  const [field,setField]=useState('failed');
  const {total,days,areas,ping,failedBatches}=data;
  const metrics={total:'Responses',failed:'Server errors',limited:'Rate limits',slow:'3 seconds or longer'};
  const average=r=>r.total?number(Math.round(r.elapsed/r.total))+' ms':'—';
  const time=new Date(data.asOf).toLocaleTimeString('en-GB',{timeZone:'Africa/Lagos',hour:'2-digit',minute:'2-digit'});
  return <div className="space-y-5">
    <section className="panel space-y-3">
      <div className="trend-header">
        <h2 className="heading">System health</h2>
        <span className="text-sm muted">{days[0].date} to {days.at(-1).date} · {time} Lagos</span>
      </div>
      <p>Database response now · <strong>{ping==null?'Unavailable':ping+' ms'}</strong></p>
      {failedBatches>0&&<p role="alert">Some counts may be incomplete. {failedBatches} batches failed to save since restart.</p>}
      {!total.total?<p>No API responses recorded yet.</p>:<>
        <div className="trend-cards">
          {Object.entries(metrics).map(([key,title])=><button key={key} type="button" aria-pressed={field===key} onClick={()=>setField(key)}>
            <span>{title}</span><b>{number(total[key])}</b>
            <small>{key==='total'?'Average · '+average(total):percent(total[key],total.total)+' of responses'}</small>
          </button>)}
        </div>
        <h3 className="font-semibold">{metrics[field]} by day</h3>
        <Lines key={field} title={metrics[field]} rows={days.map(d=>({
          date:d.date,value:d.total?d[field]:null,
          detail:d.total?(field==='total'?'Average · '+average(d):percent(d[field],d.total)+' of '+number(d.total)):'No recorded responses'
        }))}/>
        <p className="text-sm muted">Today is still in progress. Gaps mean no responses were recorded. Slow responses can also be errors.</p>
      </>}
    </section>
    {!!total.total&&<section className="panel space-y-3">
      <h2 className="heading">Where did requests fail?</h2>
      <Bars items={areas.map(r=>[r.area+' · server errors',r.failed])}/>
      <Table headers={['Area','Responses','Server errors','Rate limits','Other rejections','3s or longer','Average time']}
        rows={areas.map(r=>[r.area,r.total,r.failed,r.limited,r.rejected,r.slow,average(r)])}/>
      <p className="text-sm muted">Server errors are 5xx responses. Rate limits are 429 responses. Other 4xx responses include wrong passwords and invalid forms.</p>
    </section>}
    <details className="panel text-sm space-y-2">
      <summary className="cursor-pointer font-semibold">What is measured?</summary>
      <p>Completed sign-in, signup, sign-out and academic API requests. Admin reports, analytics events and session checks are excluded. One student action can make several requests.</p>
      <p>Times measure server processing. The database figure is a single ping on refresh. A disconnected device or an offline server may leave no record. These figures cannot establish uptime or count app crashes.</p>
      <p>Counts save every 15 seconds. A restart can lose recent responses.</p>
    </details>
  </div>;
}
