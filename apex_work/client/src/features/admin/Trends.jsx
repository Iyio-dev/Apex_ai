import React,{useState} from 'react';
import {useLoad} from '../../hooks/useLoad';
import './trends.css';

const date=d=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Africa/Lagos'});
const round=n=>Math.round(n*10)/10;
const fmt=n=>n==null?'—':n.toLocaleString('en-GB');
const rate=w=>w.previous?100*w.returned/w.previous:null;
const span=rows=>date(rows[0].date)+' – '+date(rows.at(-1).date);

export function Delta({value,base,points=false}){
  if(value==null||base==null)return <span className="muted">No comparison</span>;
  const delta=value-base;
  if(!delta)return <span className="muted">→ No change</span>;
  const amount=Math.abs(points||!base?delta:100*delta/base);
  return <strong className={delta>0?'rise':'fall'}>
    {delta>0?'↑ ':'↓ '}{!points&&!base?'From zero':(round(amount)||'<0.1')+(points?' percentage points':'%')}
  </strong>;
}

// A missing denominator interrupts a line. It must never be plotted as 0%.
function Lines({rows,prior,percent=false,title}){
  const [focus,setFocus]=useState(null);
  const i=focus??rows.length-1;
  const series=prior?[prior,rows]:[rows];
  const max=percent?100:Math.max(2,Math.ceil(Math.max(...series.flat().map(p=>p.value??0))/2)*2);
  const x=j=>100*j/(rows.length-1);
  const y=v=>100-100*v/max;
  const label=p=>p.value==null?'No baseline':fmt(round(p.value))+(percent?'%':'');
  return <div className="trend-plot">
    <div className="trend-key" aria-live="polite">
      <strong>● {date(rows[i].date)} · {label(rows[i])}</strong>
      {prior?<span>┄ {date(prior[i].date)} · {label(prior[i])}</span>:<span>{rows[i].detail}</span>}
    </div>
    <div className={rows.length===7?"trend-chart seven":"trend-chart"} role="group" aria-label={title}>
      {[max,max/2,0].map(v=><div key={v} className="trend-rule" style={{top:y(v)+'%'}}><span>{fmt(v)}{percent?'%':''}</span></div>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {series.map((line,k)=><path key={k} d={line.map((p,j)=>p.value==null?'':((line[j-1]?.value==null?'M':'L')+x(j)+' '+y(p.value))).join(' ')}
          fill="none" vectorEffect="non-scaling-stroke" strokeWidth={line===rows?3:2}
          stroke={line===rows?'#3881fa':'#94a3b8'} strokeDasharray={line===rows?undefined:'6 5'}/>)}
      </svg>
      {series.map((line,k)=>line.map((p,j)=>p.value!=null&&<span key={k+'-'+j} className={'trend-dot '+(line===rows?'current':'')} style={{left:x(j)+'%',top:y(p.value)+'%'}}/>))}
      {rows.map((p,j)=><button key={p.date} type="button" style={{left:x(j)+'%',width:(90/rows.length)+'%'}}
        aria-label={date(p.date)+' '+label(p)+(prior?' versus '+date(prior[j].date)+' '+label(prior[j]):' '+p.detail)}
        aria-pressed={j===i} onMouseEnter={()=>setFocus(j)} onFocus={()=>setFocus(j)} onClick={()=>setFocus(j)}>
        <span>{date(p.date)}</span>
      </button>)}
    </div>
  </div>;
}

const metrics={joined:'New students',login:'Student logins',students:'Students who submitted',assessments:'Assessments completed'};
export function Trends({data}){
  const [key,select]=useState('students');
  const {trend,traffic,comparison,weeks,yesterday}=data;
  const days=trend.map(d=>{
    const counts=traffic?.days.find(r=>r.day===d.date);
    const partial=counts?.partial&&d!==trend.at(-1);
    return {...d,login:partial?null:counts?.students,assessments:d.daily+d.practice};
  });
  const today=days.at(-1),before=days.slice(0,7),week=days.slice(7,14);
  const previous=yesterday;
  const total=(rows,k)=>k==='students'?(rows===week?comparison.current:comparison.previous):
    rows.some(d=>d[k]==null)?null:rows.reduce((n,d)=>n+d[k],0);
  const line=rows=>rows.map(d=>({date:d.date,value:d[key]}));
  const last=weeks.at(-1),pct=rate(last);
  return <>
    <section className="panel space-y-3">
      <div className="trend-header"><h2 className="heading">Today so far</h2>
        <span className="muted text-sm">{date(today.date)} · {new Date(data.asOf).toLocaleTimeString('en-GB',{timeZone:data.timezone,hour:'2-digit',minute:'2-digit'})} Lagos</span></div>
      <p className="text-sm muted">Arrows compare with yesterday at the same time.</p>
      <div className="trend-cards">{Object.entries(metrics).map(([k,name])=>
        <div key={k}><span>{name}</span><b>{fmt(today[k])}</b> {k==='login'?<small>{traffic?.days.at(-1).partial?'Since counting began':'Successful sign-ins today'}</small>:<>
          <Delta value={today[k]} base={previous[k]}/><small>Yesterday · {fmt(previous[k])}</small></>}</div>)}</div>
      <p className="muted text-sm">{traffic?'Repeat logins count. Staff and restored sessions are excluded.':'Login totals unavailable.'} {traffic?.dropped>0&&'Some counts may be incomplete.'} {today.daily} daily and {today.practice} practice assessments completed.</p>
    </section>
    <section className="panel space-y-3">
      <h2 className="heading">Last 7 full days</h2>
      <p className="muted text-sm">{span(week)} vs {span(before)} · Select a metric to change the graph.</p>
      <div className="trend-cards">{Object.entries(metrics).map(([k,name])=>
        <button key={k} type="button" disabled={total(week,k)==null} aria-pressed={key===k} onClick={()=>select(k)}>
          <span>{name}</span><b>{fmt(total(week,k))}</b>
          <Delta value={total(week,k)} base={total(before,k)}/><small>Prior week · {fmt(total(before,k))}</small>
        </button>)}</div>
      {total(before,'login')==null&&<p className="muted text-sm">A dash means a full week of login counts is unavailable.</p>}
      <h3 className="font-semibold">{metrics[key]} by day</h3>
      <Lines key={key} title={metrics[key]} rows={line(week)} prior={line(before)}/>
      <p className="muted text-sm">{key==='students'?'Each student counts once per week in the totals and once per day on the graph.':key==='login'?'Successful student sign-ins, including repeat logins.':key==='assessments'?'Daily and practice assessments, including revision.':'New student accounts only.'}</p>
      <details><summary className="cursor-pointer text-sm">Daily totals for both weeks</summary>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Day','Joined','Logins','Students who submitted','Completed'].map(t=><th key={t}>{t}</th>)}</tr></thead>
          <tbody>{days.slice(0,14).reverse().map(d=><tr key={d.date} className="text-center"><td>{date(d.date)}</td>{Object.keys(metrics).map(k=><td key={k}>{fmt(d[k])}</td>)}</tr>)}</tbody></table></div>
      </details>
    </section>
    <section className="panel space-y-3">
      <h2 className="heading">Weekly retention</h2>
      <div className="trend-header"><strong className="text-3xl">{pct==null?'—':round(pct)+'%'}</strong>
        <Delta value={pct} base={rate(weeks.at(-2))} points/></div>
      <p>{last.previous?last.returned+' of '+last.previous+' students who submitted in '+span(before)+' submitted again in '+span(week)+'.':'Nobody submitted in the earlier week, so there is no return rate.'}</p>
      {weeks.some(w=>w.previous>0)&&<Lines title="Weekly retention" percent rows={weeks.map(w=>({date:w.end,value:rate(w),detail:w.previous?w.returned+' of '+w.previous+' returned':'No earlier submissions'}))}/>}
      <p className="text-sm muted">Each date ends a seven-day period. The change compares the two latest weekly rates. Gaps mean there was no earlier group.</p>
    </section>
  </>;
}

function Ranking(){
  const {data,loading,error,refresh}=useLoad('/admin/learning-data/student-activity');
  if(loading)return <p role="status">Loading students…</p>;
  if(error)return <button className="underline" onClick={refresh}>Retry loading activity</button>;
  return <div className="space-y-3">
    <p className="text-sm muted">Top 10 by days with a submission, then completions · {date(data.from)} – {date(data.through)}, including today</p>
    {!data.students.length&&<p>No saved submissions in this period.</p>}
    {data.students.map((s,i)=><div key={i}>
      <div className="trend-header"><strong className="break-all">{i+1}. {s.name}</strong><span>{s.days} of 7 days · {s.total} completed</span></div>
      <div className="trend-track"><div style={{width:s.days/7*100+'%'}}/></div>
      <small className="muted">Last submission · {date(s.last)}</small>
    </div>)}
  </div>;
}
export function Activity(){
  const [open,setOpen]=useState(false);
  return <section className="panel space-y-3">
    <div className="trend-header"><h2 className="heading">Most active students</h2>
      <button className="data-secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Hide names':'Show students'}</button></div>
    <p className="muted text-sm">Based on saved daily and practice assessments. Login history and scores stay private.</p>
    {open&&<Ranking/>}
  </section>;
}

export function Bars({items,max,unit=""}){
  const ceiling=max||Math.max(1,...items.map(r=>r[1]));
  return <div className="space-y-2">{items.map(([name,n])=><div key={name}>
    <div className="trend-header text-sm"><span>{name}</span><strong>{n}{unit}</strong></div>
    <div className="trend-track"><div style={{width:n/ceiling*100+'%'}}/></div>
  </div>)}</div>;
}
