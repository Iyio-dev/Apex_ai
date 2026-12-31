import { ProfileMessage } from '../../components/ui/ProfileMessage';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity as ActivityIcon, ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, ClipboardCheck, RefreshCw, UserRound } from 'lucide-react';
import { useLoad } from '../../hooks/useLoad';
import { Header } from '../../components/ui/Header';
const filters = [['','All activity'],['plans','Study plans'],['assessment','Daily assessments'],['progress','Progress'],['analysis','AI reports'],['profile','Profile']];
const icons = {plans:CalendarDays,assessment:ClipboardCheck,progress:BookOpen,analysis:BrainCircuit,profile:UserRound};
export function ActivityFeed({compact=false}) {
  const [category,setCategory] = useState(''), [offset,setOffset] = useState(0);
  const limit = compact ? 5 : 15;
  const {data,error,loading,refresh} = useLoad(`/academic/activity?limit=${limit}&offset=${offset}${category ? '&category='+category : ''}`);
  const rows = data?.results || [];
  return <section className="panel activity-panel" aria-label="Activity history">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><div><h3 className="font-bold text-lg">{compact ? 'Recent activity' : 'Your activity timeline'}</h3><p className="muted">A record of your learning journey.</p></div>{compact ? <Link className="workspace-link" to="/activity">View all <ArrowUpRight size={16}/></Link> : <button className="btn-secondary" onClick={refresh} disabled={loading}><RefreshCw size={15} className="mr-2"/> Refresh</button>}</div>
    {!compact && <div className="activity-filters" role="group" aria-label="Filter activity">{filters.map(([value,label])=><button key={value} aria-pressed={category===value} className={category===value?'selected':''} onClick={()=>{setCategory(value);setOffset(0)}}>{label}</button>)}</div>}
    {error&&<p className="workspace-error" role="alert"><ProfileMessage message={error} /></p>}
    {loading ? <p className="muted py-5" role="status">Loading your activity…</p> : error ? <button onClick={refresh} className="btn-secondary">Try again</button> : rows.length ? <ol className="activity-timeline">{rows.map(row=>{const Icon=icons[row.category]||ActivityIcon; return <li key={row._id}><span className={`activity-symbol activity-${row.category}`}><Icon size={19}/></span><div className="min-w-0 flex-1"><p className="font-semibold break-words">{row.title}</p>{row.detail&&<p className="muted break-words">{row.detail}</p>}<time className="activity-time" dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})}</time></div><Link to={row.title==='Daily assessment submitted'?'/assessment?tab=daily':row.title==='Practice assessment submitted'?'/assessment?tab=practice':row.destination} className="activity-open" aria-label={`Open ${row.category}`}><ArrowUpRight size={17}/></Link></li>})}</ol> : <div className="workspace-empty"><ActivityIcon size={28}/><h4 className="font-semibold">{category?'No matching activity':'No activity yet'}</h4><p className="muted">{category?'Try another filter.':'Your plans, practice and scores will appear here.'}</p>{!category&&<Link className="workspace-link" to="/plans">Explore study plans <ArrowUpRight size={15}/></Link>}</div>}
    {!compact&&!loading&&!error&&data?.pagination&&<div className="flex flex-wrap items-center justify-between gap-3 mt-4"><span className="muted">{data.pagination.total} recorded activities</span><div className="flex gap-2"><button className="btn-secondary" disabled={!data.pagination.hasPrevPage} onClick={()=>setOffset(Math.max(0,offset-limit))}>Previous</button><button className="btn-secondary" disabled={!data.pagination.hasNextPage} onClick={()=>setOffset(offset+limit)}>Next</button></div></div>}
  </section>;
}
export function Activity(){return <><Header title="Activity" subtitle="Review your recent study sessions and results."/><ActivityFeed/></>}
