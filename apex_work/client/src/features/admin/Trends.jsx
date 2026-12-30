import React,{useState} from 'react';
import './trends.css';

const date=d=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Africa/Lagos'});
const round=n=>Math.round(n*10)/10;
const fmt=n=>n==null?'—':n.toLocaleString('en-GB');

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
export function Lines({rows,prior,percent=false,title}){
  const [focus,setFocus]=useState(null);
  const i=focus??rows.length-1;
  const series=prior?[prior,rows]:[rows];
  const max=percent?100:Math.max(2,Math.ceil(Math.max(...series.flat().map(p=>p.value??0))/2)*2);
  const x=j=>100*j/(rows.length-1);
  const y=v=>100-100*v/max;
  const label=p=>p.value==null?'Unavailable':fmt(round(p.value))+(percent?'%':'');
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
        aria-label={date(p.date)+' '+label(p)+(prior?' versus '+date(prior[j].date)+' '+label(prior[j]):' '+(p.detail||''))}
        aria-pressed={j===i} onMouseEnter={()=>setFocus(j)} onFocus={()=>setFocus(j)} onClick={()=>setFocus(j)}>
        {(rows.length<=7||j%8===0||j===rows.length-1)&&<span>{date(p.date)}</span>}
      </button>)}
    </div>
  </div>;
}

export function Bars({items,max,unit=""}){
  const ceiling=max||Math.max(1,...items.map(r=>r[1]));
  return <div className="space-y-2">{items.map(([name,n])=><div key={name}>
    <div className="trend-header text-sm"><span>{name}</span><strong>{n}{unit}</strong></div>
    <div className="trend-track"><div style={{width:n/ceiling*100+'%'}}/></div>
  </div>)}</div>;
}

const labels={loads:'Page opens',active:'Students who submitted',logins:'Student logins',joined:'New students',completed:'Assessments completed'};
const notes={
  loads:'Includes guests and signed-in students. Reloads count again. Moving between screens inside APEX does not.',
  active:'Each student counts once per selected period and once on each day they submit a daily or practice assessment.',
  joined:'New student accounts created during the period.',
  completed:'Every submitted daily or practice assessment counts.',
  logins:'Each successful student sign-in counts, including repeat sign-ins.'
};

export function Growth({data,size,setSize,metric,select}){
  if(!data.ranges)return <p role="status">Growth totals are unavailable. Refresh to retry.</p>;
  const {current,previous}=data.ranges[size];
  const days=data.days.slice(-size);
  const traffic=key=>key==='loads'||key==='logins';
  const partial=key=>traffic(key)&&days.some(day=>day.partial||day[key]==null);
  const first=days.find(d=>d[metric]!=null);
  const recorded=key=>days.reduce((total,day)=>total+(day[key]??0),0);
  const rows=days.map(d=>({date:d.date,value:d[metric]}));
  return <section className="panel space-y-5">
    <div className="trend-header">
      <p><strong>{fmt(data.registered)}</strong> registered students</p>
      <div className="data-tabs" role="group" aria-label="Date range">
        {[1,7,30].map(n=><button key={n} aria-pressed={size===n} className={size===n?'selected':''}
          onClick={()=>setSize(n)}>{n===1?'Today':n+' days'}</button>)}
      </div>
    </div>
    <p className="text-sm muted">{size===1?'Today':date(rows[0].date)+' – '+date(rows.at(-1).date)} so far (Lagos) vs {size===1?'all of yesterday':'the previous '+size+' full days'}</p>
    <div className="trend-cards growth-cards">
      {Object.entries(labels).map(([key,title])=><button key={key} aria-pressed={metric===key} onClick={()=>select(key)}>
        <span>{title}</span><b>{fmt(current[key]??(days.some(d=>d[key]!=null)?recorded(key):null))}</b>
        {partial(key)?<small>{days.some(d=>d[key]!=null)?'Partial count':'Unavailable'}</small>:<Delta value={current[key]} base={previous[key]}/>}
      </button>)}
    </div>
    <div>
      <h2 className="heading">{labels[metric]}</h2>
      <p className="text-sm muted">{notes[metric]}{partial(metric)&&first&&(' Available from '+date(first.date)+(first.partial?' (partial day).':'.'))}</p>
    </div>
    {size===1?current[metric]!=null&&previous[metric]!=null&&!partial(metric)?
      <Bars items={[['Yesterday',previous[metric]],['Today so far',current[metric]]]}/>:
      <p>Yesterday and today cannot be compared yet.</p>:
      rows.some(row=>row.value!=null)?<Lines key={metric+size} title={labels[metric]+' per day'} rows={rows}/>:
      <p>Daily counts are unavailable for this period.</p>}
  </section>;
}
