// Build the corpus from canonical saved assessment questions. No duplicated
// student records, migration, or per-request fan-out writes are necessary.
export const SOURCES = ['daily','objective','revision'];
export const REVIEW_STATES = ['pending','approved','rejected'];
export const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export const questionKey = (source,id,index) => `${source}:${id}:${index}`;
const blank = value => ({$cond:[{$and:[{$ne:[value,null]},{$ne:[value,'']}]},value,null]});
const stringId = value => ({$convert:{input:value,to:'string',onError:'',onNull:''}});
const objectId = value => ({$convert:{input:value,to:'objectId',onError:null,onNull:null}});
export function sourceStages(source, filters = {}) {
 const daily=source==='daily';
 const q=daily?'generatedQuestions':'questions';
 const match={...(!daily?{mode:source}:{}),...(filters.attemptId?{_id:filters.attemptId}:{}),...(filters.dateRange?{createdAt:filters.dateRange}:{})};
 return [{$match:match},
  {$project:{_id:1,createdAt:1,updatedAt:1,submittedAt:1,generationStatus:1,programme:1,subject:1,topicName:1,items:`$${q}`,answers:1}},
  {$unwind:{path:'$items',includeArrayIndex:'questionIndex'}},
  ...(Number.isInteger(filters.questionIndex)?[{$match:{questionIndex:filters.questionIndex}}]:[]),
  {$set:{source:{$literal:source},key:{$concat:[source,':',stringId('$_id'),':',stringId('$questionIndex')]},
   topicId:stringId('$items.topicId'),topicObjectId:objectId('$items.topicId'),
   state:{$cond:[{$ne:[{$ifNull:['$submittedAt',null]},null]},'submitted',{$ifNull:['$generationStatus','ready']}]},
   rawAnswer:{$arrayElemAt:[{$ifNull:['$answers',[]]},'$questionIndex']}}},
  {$set:{selectedIndex:{$cond:[{$eq:['$state','submitted']},daily?{$indexOfArray:[{$map:{input:{$ifNull:['$items.options',[]]},as:'o',in:{$trim:{input:'$$o'}}}},{$trim:{input:{$ifNull:['$rawAnswer.answer','']}}}]}:{$ifNull:['$rawAnswer',-1]},-1]}}},
  {$set:{outcome:{$cond:[{$and:[{$eq:['$state','submitted']},{$gte:['$selectedIndex',0]},{$lt:['$selectedIndex',{$size:{$ifNull:['$items.options',[]]}}]}]},{$cond:[{$eq:['$selectedIndex','$items.correctIndex']},'correct','incorrect']},'unanswered']}}},
  // Explicit allowlist: user identifier, raw profile fields, and free-text feedback never leave this pipeline.
  {$project:{_id:0,key:1,source:1,createdAt:1,submittedAt:1,state:1,programme:1,topicId:1,topicObjectId:1,outcome:1,selectedIndex:1,
   subject:{$ifNull:[blank('$items.subject'),blank('$subject'),null]},topicName:{$ifNull:[blank(daily?'$items.topic':'$items.topicName'),blank('$topicName'),null]},
   fromBank:{$ne:[{$ifNull:['$items.bankId',null]},null]},
   text:'$items.text',options:'$items.options',correctIndex:'$items.correctIndex',explanation:'$items.explanation',objective:'$items.objective',coverageId:'$items.coverageId'}}
 ];
}
export function enrichStages(collections, filters={}){
 const postMatch={};
 if(filters.subject)postMatch.subject=filters.subject;
 if(filters.topicId)postMatch.topicId=filters.topicId;
 if(filters.state)postMatch.state=filters.state;
 if(filters.outcome)postMatch.outcome=filters.outcome;
 if(filters.review)postMatch.reviewStatus=filters.review;
 if(filters.difficulty)postMatch.difficulty=filters.difficulty;
 if(filters.search){const rx={$regex:escapeRegex(filters.search),$options:'i'};postMatch.$or=[{text:rx},{topicName:rx},{objective:rx},{'review.curated.text':rx},{'review.tags':rx}];}
 return [
  {$lookup:{from:collections.syllabus,localField:'topicObjectId',foreignField:'topics._id',as:'syllabuses'}},
  {$set:{syllabus:{$arrayElemAt:['$syllabuses',0]}}},
  {$set:{syllabusTopic:{$arrayElemAt:[{$filter:{input:{$ifNull:['$syllabus.topics',[]]},as:'t',cond:{$eq:['$$t._id','$topicObjectId']}}},0]}}},
  {$set:{programme:{$ifNull:['$programme','$syllabus.programme',null]},subject:{$ifNull:['$subject','$syllabus.subject','Unknown']},topicName:{$ifNull:['$topicName','$syllabusTopic.name','Unknown topic']}}},
  {$lookup:{from:collections.review,localField:'key',foreignField:'key',as:'reviews'}},
  {$set:{review:{$arrayElemAt:['$reviews',0]}}},
  {$set:{reviewStatus:{$ifNull:['$review.status','pending']},difficulty:{$ifNull:['$review.difficulty','unrated']}}},
  ...Object.keys(postMatch).length?[{$match:postMatch}]:[],
  {$project:{topicObjectId:0,syllabuses:0,syllabus:0,syllabusTopic:0,reviews:0,'review.reviewedBy':0,'review.__v':0,'review._id':0,'review.fingerprint':0}},
 ];
}
