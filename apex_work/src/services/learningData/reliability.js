import AICall from '../../models/AICall.js';
import LearningAIEvent from '../../models/LearningAIEvent.js';
import {lagosDay} from './growthMetrics.js';
import {missedCallCount} from './telemetry.js';

const DAY=86400000;
const count=condition=>({$sum:{$cond:[condition,1,0]}});
const is=outcome=>({$eq:['$outcome',outcome]});
const outcomes={total:{$sum:1},success:count(is('success')),partial:count(is('partial')),failure:count(is('failure'))};
const timing={times:{$percentile:{input:'$durationMs',p:[0.5,0.95],method:'approximate'}}};
const backup={$gt:['$attempts',1]};
const bothTokens={$and:[{$isNumber:'$inputTokens'},{$isNumber:'$outputTokens'}]};

export async function reliability(now=new Date()){
  const midnight=Date.parse(lagosDay(now)+'T00:00:00+01:00');
  const from=new Date(midnight-6*DAY);
  const match={$match:{createdAt:{$gte:from,$lte:now}}};
  const [[calls],providers]=await Promise.all([
    AICall.aggregate([match,{$facet:{
      totals:[{$group:{_id:null,...outcomes,...timing,backup:count(backup),
        recovered:count({$and:[backup,is('success')]}),noAttempt:count({$eq:['$attempts',0]})}}],
      features:[{$group:{_id:'$feature',...outcomes}},{$sort:{total:-1,_id:1}}],
      daily:[{$group:{_id:{$dateToString:{date:'$createdAt',timezone:'Africa/Lagos',format:'%Y-%m-%d'}},...outcomes}}]
    }}]).option({maxTimeMS:6000}),
    LearningAIEvent.aggregate([match,{$group:{_id:'$provider',...outcomes,...timing,
      requests:{$sum:'$requests'},limited:count({$eq:['$httpStatus',429]}),
      invalid:count({$or:[{$eq:['$errorCode','AI_INVALID_RESPONSE']},{$eq:[{$type:'$validationReason'},'string']},{$eq:['$errorCode','json_validate_failed']}]}),
      measured:count(bothTokens),tokens:{$sum:{$cond:[bothTokens,{$add:['$inputTokens','$outputTokens']},0]}}
    }},{$sort:{total:-1,_id:1}}]).option({maxTimeMS:6000})
  ]);
  const days=Array.from({length:7},(_,i)=>{
    const date=lagosDay(+from+i*DAY);
    const row=calls.daily.find(d=>d._id===date);
    return {date,total:row?.total??0,success:row?.success??0};
  });
  return {from:days[0].date,through:days[6].date,days,totals:calls.totals[0]??null,
    features:calls.features,providers,missed:missedCallCount()};
}
