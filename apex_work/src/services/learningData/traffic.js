import mongoose from 'mongoose';
import {lagosDay} from './growthMetrics.js';

const DAY=86400000;
// Only a day and three totals. No account, browser or request identifiers.
const schema=new mongoose.Schema({
  _id:String,students:Number,staff:Number,loads:Number,expiresAt:Date,
  startedAt:Date
},{versionKey:false,strict:'throw'});
schema.index({expiresAt:1},{expireAfterSeconds:0});
const Traffic=mongoose.model('TrafficTotal',schema);
let dropped=0;

export function startTraffic(now=new Date()){
  return Traffic.updateOne({_id:'start'},{$setOnInsert:{startedAt:now}},{upsert:true,maxTimeMS:1500});
}
export async function incrementTraffic(field,now=new Date()){
  const day=lagosDay(now);
  const expiresAt=new Date(Date.parse(day+'T00:00:00+01:00')+90*DAY);
  try{
    await Traffic.updateOne({_id:day},{$inc:{[field]:1},$setOnInsert:{expiresAt}},
      {upsert:true,maxTimeMS:1500});
    return true;
  }catch{
    dropped++;
    return false;
  }
}
export async function trafficReport(now=new Date(),length=28){
  const end=lagosDay(now);
  const first=lagosDay(+now-(length-1)*DAY);
  const docs=await Traffic.find({$or:[{_id:'start'},{_id:{$gte:first,$lte:end}}]}).lean().maxTimeMS(3000);
  const startedAt=docs.find(d=>d._id==='start')?.startedAt;
  if(!startedAt||startedAt>now)return null;
  const start=lagosDay(startedAt);
  const days=Array.from({length},(_,i)=>{
    const day=lagosDay(+now-(length-1-i)*DAY);
    if(day<start)return {day};
    const row=docs.find(d=>d._id===day);
    return {day,partial:day===start,students:row?.students??0,staff:row?.staff??0,loads:row?.loads??0};
  });
  return {startedAt,days,dropped};
}
