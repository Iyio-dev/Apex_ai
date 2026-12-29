import React,{useState,useEffect,useRef} from 'react';
import {useAuth} from '../context/AuthContext';
import {api} from '../api';

export function LearningChoice(){
  const {user,setUser}=useAuth();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  if(user?.role!=='student')return null;
  async function change(){
    setBusy(true);
    try{
      const {enabled}=await api('/usage/learning',{method:'PUT',body:{enabled:!user.learningEnabled}});
      setUser(old=>({...old,learningEnabled:enabled}));
      setMessage(enabled?'Learning statistics enabled.':'Optional learning events erased.');
    }catch{setMessage('Could not confirm your choice. Please try again.');}
    finally{setBusy(false);}
  }
  return <section className="panel max-w-3xl mt-4 space-y-2">
    <h2 className="heading">Learning statistics · {user.learningEnabled?'On':'Off'}</h2>
    <p className="muted text-sm">Optional. Help us see which study tools students use and where they stop. For up to 90 days we link activity times, tool names, starts, outcomes and helpfulness votes to your account. The report shows group totals. These events exclude answers and messages. Turning this off erases these events and keeps your saved work.</p>
    <button type="button" className="btn" disabled={busy} onClick={change}>{user.learningEnabled?'Turn off learning statistics':'Allow learning statistics'}</button>
    <p role="status">{message}</p>
  </section>;
}

export function useInteraction(page){
  const {user}=useAuth();
  const enabled=user?.role==='student'&&user.learningEnabled;
  const seen=useRef(new Set());
  function record(body){
    if(enabled)api('/usage/interaction',{method:'POST',body}).catch(()=>{});
  }
  function once(body){
    const key=JSON.stringify(body);
    if(!enabled||seen.current.has(key))return;
    seen.current.add(key);
    record(body);
  }
  useEffect(()=>{if(page)once({kind:page});},[page,enabled]);
  return {once,record,enabled};
}

export function ChatRating({response}){
  const [state,setState]=useState('');
  const {user}=useAuth();
  if(!user?.learningEnabled||!response)return null;
  async function vote(helpful){
    setState('saving');
    try{
      await api('/usage/rating',{method:'POST',body:{response,helpful}});
      setState('saved');
    }catch{setState('retry');}
  }
  return state==='saved'?<p role="status">Thanks for your feedback.</p>:<div className="flex gap-3 text-sm">
    <span>{state==='retry'?'Try again':'Was this helpful?'}</span>
    {[true,false].map(value=><button type="button" className="underline" key={String(value)} disabled={state==='saving'} onClick={()=>vote(value)}>{value?'Yes':'No'}</button>)}
  </div>;
}

export function OutcomeChoice(){
  const {user,setUser}=useAuth();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  if(user?.role!=='student')return null;
  async function change(){
    setBusy(true);
    try{
      const {enabled}=await api('/usage/outcomes',{method:'PUT',body:{enabled:!user.outcomesEnabled}});
      setUser(old=>({...old,outcomesEnabled:enabled}));
      setMessage(enabled?'Future results can now count toward group scores.':'Your results are excluded from future reports.');
    }catch{setMessage('Could not confirm your choice. Please try again.');}
    finally{setBusy(false);}
  }
  return <section className="panel max-w-3xl mt-4 space-y-2">
    <h2 className="heading">Group score comparisons · {user.outcomesEnabled?'On':'Off'}</h2>
    <p className="muted text-sm">Optional. Let APEX compare results you submit from now on with later attempts on similar questions. Admins see scores only for groups of five or more. Turning this off keeps your study records and removes your results from future comparisons.</p>
    <button type="button" className="btn" disabled={busy} onClick={change}>{user.outcomesEnabled?'Stop sharing results':'Include my future results'}</button>
    <p role="status">{message}</p>
  </section>;
}
