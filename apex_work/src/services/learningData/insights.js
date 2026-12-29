import LearningEvent from '../../models/LearningEvent.js';
import {lagosDay} from './growthMetrics.js';
import {retention} from './retention.js';
import {outcomesReport} from './outcomes.js';
import {account,zone} from './learningReport.js';
import {droppedUsage} from './usage.js';

const DAY=86400000;
const tools={daily:'Daily assessment',practice:'Study practice',revision:'Revision',topic:'Topic tests',
  plan:'Study plans',session:'Study sessions',overview:'AI overview',chat:'Session chat',
  help:'Topic help',syllabus:'Syllabus',progress:'Progress',history:'Past assessments',reminder:'Revision reminders'};

// Count people per signal so retries and repeated ratings cannot dominate the brief.
async function sharedSignals(end){
  return LearningEvent.aggregate([
    {$match:{at:{$gte:new Date(end-7*DAY),$lt:new Date(end)}}},account,
    {$match:{'owner.0':{$exists:true},$expr:{$eq:['$consent',{$first:'$owner.learningSince'}]}}},
    {$project:{user:1,feature:1,day:{$dateToString:{format:'%Y-%m-%d',date:'$at',timezone:zone}},
      signal:{$switch:{branches:[
        {case:{$in:['$action',['failed','submissionFailed','helpful','unhelpful']]},then:'$action'},
        {case:{$in:['$action',['requested','ready','scheduled','deleted','recovered']]},then:null}
      ],default:'use'}}}},
    {$match:{signal:{$ne:null}}},
    {$group:{_id:{feature:'$feature',signal:'$signal',user:'$user'},days:{$addToSet:'$day'}}},
    {$group:{_id:{feature:'$_id.feature',signal:'$_id.signal'},students:{$sum:1},
      repeat:{$sum:{$cond:[{$gte:[{$size:'$days'},2]},1,0]}}}},
    {$match:{students:{$gte:5}}},
    {$sort:{students:-1,'_id.feature':1,'_id.signal':1}}
  ]).option({maxTimeMS:8000});
}

export function buildBrief(end,growth,signals,outcomes,dropped=false){
  const facts=[],actions=[],notes=[];
  const add=(owner,task,why,check)=>actions.push({owner,task,why,check});
  if(!signals)notes.push('Shared activity is unavailable.');
  else if(dropped)notes.push('Some shared events were lost. Activity suggestions are paused.');
  else {
    const find=key=>signals.find(s=>s._id.signal===key&&s.students>=5);
    const describe=(s,text)=>s.students+' students '+text+' · '+tools[s._id.feature]+'.';
    const error=find('submissionFailed')||find('failed');
    if(error){
      const submission=error._id.signal==='submissionFailed';
      add('Engineering',submission?'Test submitting on a phone and retry after a connection drop.':'Reproduce the failed request and check the error logs.',
        describe(error,submission?'had trouble submitting':'saw a failed request'),'Count students with the same error next week.');
    }
    const use=find('use');
    if(use)facts.push(use.repeat+' of '+use.students+' students used '+tools[use._id.feature]+' on two or more days.');
    const good=find('helpful'),bad=find('unhelpful');
    if(good)facts.push(describe(good,'gave a helpful rating'));
    if(bad)facts.push(describe(bad,'gave an unhelpful rating'));
    if(!good&&!bad)notes.push('Too few shared ratings to report feedback.');
    if(!error)notes.push('No error group reached the reporting minimum.');
    if(!use)notes.push('Too little shared activity to compare feature use.');
  }
  if(growth){
    const {current:c,funnel:f}=growth;
    facts.unshift(f.waiting+' new accounts this week, compared with '+f.joined+' the week before.',
      c.current+' students submitted this week. '+(c.previous?c.returned+' of '+c.previous+' from the previous week returned.':'No one submitted the week before.'));
    if(f.joined)facts.push('Of '+f.joined+' who joined the previous week, '+f.submitted+' completed a profile and submitted within seven days. '+f.unknown+' had unclear records.');
    if(f.estimated)notes.push('Profile dates were estimated for '+f.estimated+' students.');
    if(f.joined<10||c.previous<10)notes.push('Small groups. Talk to students before drawing conclusions.');
    if(f.noProfile||f.noSubmission){
      if(f.noProfile>=f.noSubmission)add('Product','Watch a new student choose subjects and save a profile.',
        f.noProfile+' of '+f.joined+' earlier signups had no valid profile within seven days.','Compare seven-day profile completion once the next group has had a full week.');
      else add('Product','Test a direct link to the first assessment after profile setup.',
        f.noSubmission+' of '+f.profile+' students finished setup but did not submit in their first week.','Compare first-week submissions after setup.');
    }
    if(c.missed)add('Founder','Ask students from last week what shaped their study routine.',
      c.missed+' of '+c.previous+' previous submitters did not submit this week.','Check how many of this week’s submitters return.');
    if(!f.waiting)add('Founder','Invite a small study group to try one assessment.',
      'No new student accounts this week.','Count new signups and first submissions.');
  }else notes.push('Signup and return figures are unavailable.');
  if(signals&&!dropped){
    const bad=signals.find(s=>s._id.signal==='unhelpful'&&s.students>=5);
    if(bad)add('Product','Try common questions and review the explanations for accuracy.',
      bad.students+' students rated '+tools[bad._id.feature]+' unhelpful.','Compare helpful and unhelpful ratings.');
  }
  if(outcomes?.scores){
    const {before,after}=outcomes.scores;
    facts.push('Over 30 days, '+outcomes.matched+' students averaged '+before+'% then '+after+'% on comparable fresh questions. This does not establish cause.');
  }else notes.push(outcomes?'Too few comparable results over 30 days to report scores.':'Score comparison is unavailable.');
  return {from:lagosDay(end-7*DAY),to:lagosDay(end-1),review:lagosDay(end+7*DAY),facts,notes,actions:actions.slice(0,3)};
}

export async function weeklyInsights(now=new Date()){
  const end=Date.parse(lagosDay(now)+'T00:00:00+01:00');
  const results=await Promise.allSettled([retention(7,now),sharedSignals(end),outcomesReport(now)]);
  if(results.every(r=>r.status==='rejected'))throw results[0].reason;
  return buildBrief(end,...results.map(r=>r.value),droppedUsage()>0);
}
