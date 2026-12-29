import React,{useEffect,useState} from 'react';
import {Capacitor} from '@capacitor/core';
import {api} from '../api';
import {useAuth} from '../context/AuthContext';

const KEY='apex.optional.visits.v1';
const HALF_HOUR=30*60*1000;
const allowed=(value,list)=>list.includes(value)?value:'unknown';
export function tags(){
  const params=new URLSearchParams(location.search);
  const source=allowed(params.get('utm_source')||params.get('ref'),['whatsapp','linkedin','school','friend']);
  const campaign=allowed(params.get('utm_campaign'),['jamb','waec','jupeb']);
  const platform=Capacitor.getPlatform()==='android'?'android':window.matchMedia?.('(display-mode: standalone)').matches?'pwa':'web';
  return {source,campaign,platform};
}
function preferences(){
  try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}
}
export function signupTags(){
  const last=preferences();
  const current=tags();
  if(!last.enabled || Date.now()-last.at>=HALF_HOUR || !last.tags)return current;
  return {source:allowed(last.tags.source,['whatsapp','linkedin','school','friend']),campaign:allowed(last.tags.campaign,['jamb','waec','jupeb']),platform:current.platform};
}
const inFlight=new Set();
function send(kind,visit,labels){
  const request=api('/usage/public',{method:'POST',body:{kind,visit,tags:labels,allowed:true}}).catch(()=>{});
  inFlight.add(request);
  request.finally(()=>inFlight.delete(request));
}
export function publicVisit(download=false){
  try{
    const state=preferences();
    if(!state.enabled)return;
    const now=Date.now();
    if(!state.visit||now-state.at>=HALF_HOUR){
      state.visit=crypto.randomUUID();
      state.tags=tags();
      state.history=(state.history||[]).filter(v=>now-v.time<90*86400000);
      state.history.push({id:state.visit,time:now});
    }
    state.at=now;
    localStorage.setItem(KEY,JSON.stringify(state));
    send('visit',state.visit,state.tags);
    if(download)send('download',state.visit,state.tags);
  }catch{/* Optional metrics cannot block navigation or downloads. */}
}

export function VisitChoice(){
  const [enabled,setEnabled]=useState(()=>!!preferences().enabled);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    if(!enabled)return;
    const visible=()=>{if(document.visibilityState==='visible')publicVisit();};
    visible();
    document.addEventListener('visibilitychange',visible);
    return ()=>document.removeEventListener('visibilitychange',visible);
  },[enabled]);
  async function change(on){
    setBusy(true);
    setMessage('');
    try{
      const state=preferences();
      localStorage.setItem(KEY,JSON.stringify({...state,enabled:on}));
      setEnabled(on);
      if(!on){
        await Promise.allSettled([...inFlight]);
        const ids=(state.history||[]).map(v=>v.id);
        for(let i=0;i<ids.length;i+=100){
          await api('/usage/forget',{method:'POST',body:{visits:ids.slice(i,i+100)}});
        }
        localStorage.removeItem(KEY);
        setMessage('Optional visits cleared for this browser.');
      }
    }catch{setMessage('Could not finish saving your choice. Please retry.');}
    finally{setBusy(false);}
  }
  return <details className="max-w-6xl mx-auto mt-3">
    <summary className="cursor-pointer">Optional visit statistics · {enabled?'On':'Off'}</summary>
    <p className="my-2">APEX counts page loads separately without a visit code. Help us count public visits and Android download clicks for up to 90 days. We use a random visit code, time, platform and approved campaign labels. Your account choice is separate. You can study with both off.</p>
    <button disabled={busy} className="underline mr-4" onClick={()=>change(true)}>Allow visits</button>
    <button disabled={busy} className="underline" onClick={()=>change(false)}>Turn off and clear</button>
    <p role="status">{message}</p>
  </details>;
}

export const usageNotice='APEX counts successful logins by day without account details. Optional. Share when you sign in, sign out, open your workspace or save your profile. We link these events to your account for up to 90 days and show admins grouped totals. You can turn this off and erase these events in Academic profile.';

export function AccountChoice(){
  const {user,setUser}=useAuth();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  if(user?.role!=='student')return null;
  async function change(){
    setBusy(true);
    try{
      const {enabled}=await api('/usage/consent',{method:'PUT',body:{enabled:!user.usageEnabled}});
      setUser(old=>({...old,usageEnabled:enabled}));
      setMessage(enabled?'Activity sharing is on.':'Activity sharing is off. Optional account events cleared.');
    }catch{setMessage('Could not confirm your choice. Please try again.');}
    finally{setBusy(false);}
  }
  return <section className="panel max-w-3xl mt-4 space-y-2">
    <h2 className="heading">Activity sharing · {user.usageEnabled?'On':'Off'}</h2>
    <p className="muted text-sm">{usageNotice} Your saved study records stay in place.</p>
    <button type="button" className="btn" disabled={busy} onClick={change}>{user.usageEnabled?'Turn off and erase events':'Allow activity sharing'}</button>
    <p role="status">{message}</p>
  </section>;
}

export function useWorkspaceVisits(user){
  useEffect(()=>{
    if(user?.role!=='student'||!user.usageEnabled)return;
    let last=0;
    function signal(){
      if(document.visibilityState!=='visible'||Date.now()-last<60000)return;
      last=Date.now();
      api('/usage/workspace',{method:'POST',body:{}}).catch(()=>{});
    }
    signal();
    const events=['visibilitychange','pointerdown','keydown','scroll'];
    events.forEach(name=>document.addEventListener(name,signal,true));
    return ()=>events.forEach(name=>document.removeEventListener(name,signal,true));
  },[user?.id,user?.role,user?.usageEnabled]);
}
