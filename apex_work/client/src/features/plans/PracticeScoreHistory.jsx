import { ProfileMessage } from '../../components/ui/ProfileMessage';
import React,{useState} from 'react';
import { History } from 'lucide-react';
import { useLoad } from '../../hooks/useLoad';
import { prettyDate } from '../../lib/format';
export function PracticeScoreHistory({topicId,planId,mode,compact=false}){
 const [offset,setOffset]=useState(0);const limit=compact?5:12;
 const query=new URLSearchParams({offset:String(offset),limit:String(limit),...(topicId?{topicId}:{}),...(planId?{planId}:{}),...(mode?{mode}:{})});
 const {data,error,loading,refresh}=useLoad(`/academic/practice/scores?${query}`);
 return <section className={compact?'space-y-2':'panel space-y-3'}><div className="dashboard-section-title"><div><h3 className="font-bold"><History size={17} className="inline mr-2"/>{compact?'Previous scores':'Topic and revision scores'}</h3><p className="muted">Your latest scores appear first.</p></div><button className="btn-secondary" onClick={refresh} disabled={loading}>Refresh</button></div>{loading?<p className="muted">Loading scores…</p>:error?<p role="alert" className="workspace-error"><ProfileMessage message={error} /></p>:!data?.results?.length?<p className="muted">No marked tests yet.</p>:data.results.map((r,i)=><div className="score-history-row" key={r.id}><div><strong>{r.mode==='revision'?'Revision practice':r.topic||'Topic assessment'}</strong><p className="muted">{r.programme?`${r.programme} · `:''}{r.subject?`${r.subject} · `:''}{prettyDate(r.submittedAt)}{offset===0&&i===0?' · Latest':''}</p></div><div className="text-right"><strong>{r.score}/{r.total}</strong><p className="muted">{r.percentage}%</p></div></div>)}{data?.pagination&&<div className="flex gap-2 flex-wrap"><button className="btn-secondary" disabled={offset===0||loading} onClick={()=>setOffset(Math.max(0,offset-limit))}>Previous</button><button className="btn-secondary" disabled={!data.pagination.hasNextPage||loading} onClick={()=>setOffset(offset+limit)}>Next</button></div>}</section>;
}
