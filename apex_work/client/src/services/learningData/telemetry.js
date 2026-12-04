import mongoose from 'mongoose';
import LearningAIEvent from '../../models/LearningAIEvent.js';

// Keep telemetry bounded during a DB outage: at most eight in-flight writes,
// and no more than one second of additional wait per provider attempt.
let pending=0;
export async function recordAIEvent(event){
 if(mongoose.connection.readyState!==1||pending>=8)return;
 pending++;
 let timer;
 const write=LearningAIEvent.create(event).catch(()=>{
   console.warn('Learning data telemetry write failed',{feature:event.feature,provider:event.provider,outcome:event.outcome});
 }).finally(()=>{pending--;clearTimeout(timer);});
 try{await Promise.race([write,new Promise(resolve=>{timer=setTimeout(resolve,1000);})]);}finally{clearTimeout(timer);}
}
