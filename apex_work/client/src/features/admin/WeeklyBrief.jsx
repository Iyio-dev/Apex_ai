import React,{useState} from 'react';
import {useLoad} from '../../hooks/useLoad';

function Report(){
  const {data,error,loading,refresh}=useLoad('/admin/learning-data/insights');
  if(loading)return <p role="status">Checking the last seven full days…</p>;
  if(error||!data)return <p role="alert">Weekly report unavailable. <button className="underline" onClick={refresh}>Try again</button></p>;
  return <div className="space-y-4">
    <p className="muted text-sm">{data.from} to {data.to} · Lagos time</p>
    <ul className="space-y-1 list-disc pl-5">{data.facts.map(text=><li key={text}>{text}</li>)}</ul>
    <h3 className="font-bold">What to try next</h3>
    {data.actions.length===0&&<p>No clear priority from the available data. Check again next week.</p>}
    <ol className="list-decimal pl-5 space-y-3">
      {data.actions.map(a=><li key={a.task}>
        <strong>{a.task}</strong>
        <p>{a.why}</p>
        <p className="muted text-sm">{a.owner} · {a.check}</p>
      </li>)}
    </ol>
    <p className="font-semibold">Review on {data.review}</p>
    <details className="muted text-sm space-y-1">
      <summary className="cursor-pointer">What these numbers cover</summary>
      {data.notes.map(text=><p key={text}>{text}</p>)}
      <p>Tool use, errors and ratings cover students who opted in. Each reported group needs five students. Costs are unavailable.</p>
    </details>
  </div>;
}

export function WeeklyBrief(){
  const [open,setOpen]=useState(false);
  return <section className="panel space-y-3">
    <button type="button" className="flex w-full items-center justify-between text-left gap-3" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <span className="heading">Weekly growth insights</span>
      <span className="text-sm underline">{open?'Hide':'Show actions'}</span>
    </button>
    {open&&<Report/>}
  </section>;
}
