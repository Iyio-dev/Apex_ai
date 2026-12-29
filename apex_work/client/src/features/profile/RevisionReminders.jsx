import React,{useState,useEffect} from "react";
import {Capacitor} from "@capacitor/core";
import {LocalNotifications as notifications} from "@capacitor/local-notifications";
import {api} from "../../api";
import {useAuth} from "../../context/AuthContext";

const native=Capacitor.getPlatform()==="android";
const first=2000000100,limit=30;
const key=id=>"apex-review-time-"+id;
const ids=Array.from({length:limit},(_,i)=>({id:first+i}));
let queue=Promise.resolve();
let owner;
function serialize(task){
  const result=queue.then(task);
  queue=result.catch(()=>{});
  return result;
}
const cancel=()=>notifications.cancel({notifications:ids});
async function schedule(id,time,manual=false){
  if(!time){await cancel();return 0}
  const permission=await notifications.checkPermissions();
  if(permission.display!=="granted"){
    if(!manual || (await notifications.requestPermissions()).display!=="granted")
      throw new Error("Allow notifications in Android settings.");
  }
  let data;
  try{data=await api("/academic/evidence")}
  catch(e){
    if([401,403,404].includes(e.status))await cancel();
    throw new Error("Revision dates are unavailable. Try again later.");
  }
  if(owner!==id)return 0;
  const [hour,minute]=time.split(":").map(Number);
  const now=Date.now();
  const dates=new Set();
  for(const topic of data.topics){
    for(const due of topic.reviewDates||[]){
      const at=new Date(Math.max(now,due));
      at.setHours(hour,minute,0,0);
      if(at.getTime()<=now || at.getTime()<due)at.setDate(at.getDate()+1);
      dates.add(at.getTime());
    }
  }
  const pending=(await notifications.getPending()).notifications;
  const items=[];
  for(const stamp of [...dates].sort((a,b)=>a-b)){
    if(items.length>=limit)break;
    const at=new Date(stamp);
    const clash=pending.some(n=>{
      if(n.id>=first&&n.id<first+limit)return false;
      const on=n.schedule?.on;
      return (on?.hour===hour && on?.minute===minute) ||
        Math.abs(new Date(n.schedule?.at).getTime()-stamp)<60000;
    });
    if(clash)continue;
    items.push({id:first+items.length,title:"APEX revision",body:"Open Progress to see what’s due for review.",schedule:{at}});
  }
  await cancel();
  if(items.length)await notifications.schedule({notifications:items});
  return items.length;
}

export function useRevisionReminders(id,loading,enabled){
  useEffect(()=>{
    if(!native||!enabled||!id)return;
    const listener=notifications.addListener("localNotificationActionPerformed",({notification})=>{
      if(notification.id>=first&&notification.id<first+limit) api('/usage/interaction',{method:'POST',body:{kind:'reminder'}}).catch(()=>{});
    });
    return ()=>{listener.then(handle=>handle.remove()).catch(()=>{});};
  },[id,enabled]);
  useEffect(()=>{
    if(!native||loading)return;
    owner=id;
    const update=()=>serialize(async()=>{
      if(owner!==id)return;
      if(!id || !localStorage.getItem(key(id)))return cancel();
      await schedule(id,localStorage.getItem(key(id)));
    });
    update();
    window.addEventListener("focus",update);
    window.addEventListener("apex:revision-sync",update);
    return ()=>{
      owner=undefined;
      window.removeEventListener("focus",update);
      window.removeEventListener("apex:revision-sync",update);
    };
  },[id,loading]);
}

export function RevisionReminders(){
  const {user}=useAuth();
  const id=user?.id;
  const saved=id&&native?localStorage.getItem(key(id)):null;
  const [time,setTime]=useState(saved||"17:00");
  const [enabled,setEnabled]=useState(Boolean(saved));
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  if(!native||!id)return null;
  async function save(){
    setBusy(true);
    try{
      const n=await serialize(async()=>{
        const count=await schedule(id,enabled?time:null,true);
        if(enabled)localStorage.setItem(key(id),time);
        else localStorage.removeItem(key(id));
        return count;
      });
      setMessage(enabled?`${n} revision reminders scheduled. Check Progress for due topics.`:"Revision reminders off.");
    }catch(e){setMessage(e.message||"Could not update revision reminders.")}
    finally{setBusy(false)}
  }
  return <div className="space-y-2 border-t pt-4">
    <label className="flex justify-between gap-3 font-semibold">Revision reminders
      <input type="checkbox" checked={enabled} disabled={busy} onChange={e=>setEnabled(e.target.checked)}/>
    </label>
    <p className="muted text-sm">One reminder per review day on this phone. Times already used by another reminder are skipped.</p>
    <input type="time" className="field" aria-label="Revision reminder time" value={time} disabled={!enabled||busy} onChange={e=>setTime(e.target.value)}/>
    <button className="btn-secondary" type="button" disabled={busy||(enabled&&!time)} onClick={save}>Save revision reminders</button>
    <p role="status">{message}</p>
  </div>
}
