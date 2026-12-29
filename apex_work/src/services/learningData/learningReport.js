import {droppedUsage} from './usage.js';
import LearningEvent,{features} from '../../models/LearningEvent.js';
import StudyPlan from '../../models/StudyPlan.js';
import User from '../../models/User.js';
import {assessments} from './learningEvents.js';
import {lagosDay} from './growthMetrics.js';

const DAY=86400000;
export const zone='Africa/Lagos';
export const account={$lookup:{from:User.collection.name,foreignField:'_id',localField:'user',as:'owner',
  pipeline:[{$match:{role:'student',learningSince:{$type:'date'}}},{$project:{learningSince:1,_id:0}}]}};
const sum=condition=>({$sum:{$cond:[condition,1,0]}});
export async function learningReport(now=new Date()){
  const start=new Date(lagosDay(now)+'T00:00:00+01:00');
  const from=new Date(+start-27*DAY);
  const cutoff=new Date(+now-DAY);
  const [stats,due]=await Promise.all([
    LearningEvent.aggregate([
      {$match:{at:{$gte:from,$lte:now}}},account,
      {$match:{$expr:{$and:[{$eq:[{$size:'$owner'},1]},{$eq:['$consent',{$first:'$owner.learningSince'}]}]}}},
      {$facet:{
        coverage:[{$group:{_id:null,first:{$min:'$at'}}}],
        actions:[{$group:{_id:{feature:'$feature',action:'$action'},count:{$sum:1}}}],
        adoption:[
          {$match:{action:{$nin:['requested','ready','scheduled','failed','submissionFailed','deleted','recovered']}}},
          {$group:{_id:{feature:'$feature',user:'$user'},days:{$addToSet:{$dateToString:{format:'%Y-%m-%d',date:'$at',timezone:zone}}}}},
          {$group:{_id:'$_id.feature',students:{$sum:1},repeat:sum({$gte:[{$size:'$days'},2]})}}
        ],
        attempts:[
          {$match:{feature:{$in:assessments},action:{$in:['started','submitted']}}},
          {$group:{_id:{feature:'$feature',user:'$user',target:'$target'},
            started:sum({$eq:['$action','started']}),submitted:sum({$eq:['$action','submitted']}),
            mature:sum({$and:[{$eq:['$action','started']},{$lte:['$at',cutoff]}]})}},
          {$group:{_id:'$_id.feature',started:sum({$gt:['$started',0]}),submitted:sum({$gt:['$submitted',0]}),
            mature:sum({$gt:['$mature',0]}),unfinished:sum({$and:[{$gt:['$mature',0]},{$eq:['$submitted',0]}]})}}
        ]
      }}
    ]).option({maxTimeMS:8000}),
    StudyPlan.aggregate([account,{$match:{'owner.0':{$exists:true}}},{$unwind:'$activities'},
      {$match:{'activities.date':{$gte:from,$lt:start},$expr:{$gte:['$activities.date',{$first:'$owner.learningSince'}]}}},
      {$group:{_id:'$activities.status',count:{$sum:1}}}
    ]).option({maxTimeMS:8000})
  ]);
  const data=stats[0];
  const rows=features.map(feature=>{
    const usage=data.adoption.find(r=>r._id===feature);
    const actions=Object.fromEntries(data.actions.filter(r=>r._id.feature===feature).map(r=>[r._id.action,r.count]));
    return {feature,students:usage?.students||0,repeat:usage?.repeat||0,actions};
  });
  return {droppedSinceRestart:droppedUsage(),asOf:now,from:lagosDay(from),timezone:zone,
    first:data.coverage.length?lagosDay(data.coverage[0].first):null,rows,
    attempts:data.attempts.map(({_id,...rest})=>({feature:_id,...rest})),
    due:Object.fromEntries(due.map(r=>[r._id,r.count]))};
}
