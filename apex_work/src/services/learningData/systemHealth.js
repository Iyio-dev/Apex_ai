import mongoose from 'mongoose';
import {lagosDay} from './growthMetrics.js';

const DAY=86400000;
const fields=['total','ok','rejected','limited','failed','slow','elapsed'];
const empty=()=>Object.fromEntries(fields.map(k=>[k,0]));
const schema=new mongoose.Schema({
  _id:String,day:String,area:String,expiresAt:Date,
  ...Object.fromEntries(fields.map(k=>[k,Number]))
},{versionKey:false});
schema.index({expiresAt:1},{expireAfterSeconds:0});
const Daily=mongoose.model('DailyAPIHealth',schema);

// Only predefined groups leave this function. Never log a path or request payload.
export function areaFor(path){
  const [,root,feature]=path.toLowerCase().split('/',3);
  if(root==='auth'&&['login','register','logout'].includes(feature))return 'Accounts';
  if(root!=='academic'||feature==='admin')return null;
  if(['assessments','practice','diagnostics','hybrid','questions'].includes(feature))return 'Assessments';
  if(feature==='plans')return 'Study plans';
  if(['analysis','overview','evidence'].includes(feature))return 'Analysis and help';
  return 'Other academic tools';
}

export function addResponse(row,status,ms){
  row.total++;
  row[status>=500?'failed':status===429?'limited':status>=400?'rejected':'ok']++;
  row.elapsed+=Math.round(ms);
  if(ms>=3000)row.slow++;
}

let pending=new Map(),saving=null,failedBatches=0;
export function observeAPI(req,res,next){
  const area=areaFor(req.path);
  if(area&&req.method!=='OPTIONS'){
    const start=performance.now();
    res.once('finish',()=>{
      const day=lagosDay(Date.now());
      const key=day+':'+area;
      if(!pending.has(key))pending.set(key,{day,area,counts:empty()});
      addResponse(pending.get(key).counts,res.statusCode,performance.now()-start);
    });
  }
  next();
}

// Swap the buffer before I/O. Do not retry uncertain writes and double-count them.
export async function flushHealth(){
  if(saving)return saving;
  if(!pending.size)return;
  const batch=pending;
  pending=new Map();
  const operations=Array.from(batch,([_id,{day,area,counts}])=>({
    updateOne:{filter:{_id},upsert:true,update:{
      $inc:counts,$setOnInsert:{day,area,expiresAt:new Date(Date.parse(day+'T00:00:00+01:00')+30*DAY)}
    }}
  }));
  saving=Daily.bulkWrite(operations,{ordered:false,maxTimeMS:3000})
    .catch(()=>{failedBatches++;}).finally(()=>{saving=null;});
  return saving;
}

export function summarizeHealth(rows,now){
  const days=Array.from({length:7},(_,i)=>({date:lagosDay(+now-(6-i)*DAY),...empty()}));
  const areas=new Map(),total=empty();
  for(const row of rows){
    const day=days.find(d=>d.date===row.day);
    if(!day)continue;
    if(!areas.has(row.area))areas.set(row.area,{area:row.area,...empty()});
    for(const group of [day,areas.get(row.area),total]){
      for(const key of fields)group[key]+=row[key]??0;
    }
  }
  return {days,total,areas:[...areas.values()].sort((a,b)=>b.total-a.total||a.area.localeCompare(b.area))};
}

export async function systemHealth(now=new Date()){
  await flushHealth();
  const start=performance.now();
  const ping=await mongoose.connection.db.command({ping:1},{timeoutMS:2500})
    .then(()=>Math.round(performance.now()-start)).catch(()=>null);
  const rows=await Daily.find({_id:{$gte:lagosDay(+now-6*DAY)+':',$lt:lagosDay(+now+DAY)+':'}})
    .maxTimeMS(3000).lean();
  return {...summarizeHealth(rows,now),ping,failedBatches,asOf:now};
}
