import User from '../../models/User.js';
import Assessment from '../../models/Assessment.js';
import AIPractice from '../../models/AIPractice.js';
import {lagosDay} from './growthMetrics.js';

// Saved work only. Never attach login, learning-event or score-sharing records.
export async function studentActivity(now=new Date()){
  const from=new Date(Date.parse(lagosDay(now)+'T00:00:00+01:00')-6*86400000);
  const attempts=(model,as)=>({$lookup:{
    from:model.collection.name,localField:'_id',foreignField:'user',as,let:{joined:'$createdAt'},
    pipeline:[
      {$match:{submittedAt:{$gte:from,$lte:now},$expr:{$gte:['$submittedAt','$$joined']}}},
      {$group:{_id:{$dateToString:{date:'$submittedAt',timezone:'Africa/Lagos',format:'%Y-%m-%d'}},n:{$sum:1}}}
    ]
  }});
  const students=await User.aggregate([
    {$match:{role:'student',createdAt:{$type:'date',$lte:now}}},
    {$project:{createdAt:1,name:1}},
    attempts(Assessment,'daily'),attempts(AIPractice,'practice'),
    {$project:{name:1,dates:{$setUnion:['$daily._id','$practice._id']},
      total:{$add:[{$sum:'$daily.n'},{$sum:'$practice.n'}]}}},
    {$match:{total:{$gt:0}}},
    {$project:{name:1,total:1,days:{$size:'$dates'},last:{$max:'$dates'}}},
    {$sort:{days:-1,total:-1,last:-1,_id:1}},{$limit:10},{$unset:'_id'}
  ]).option({maxTimeMS:8000});
  return {from:lagosDay(from),through:lagosDay(now),students};
}
