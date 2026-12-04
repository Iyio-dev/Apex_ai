// Observed performance from the student's own submitted assessments only.
// Do not infer mastery or weakness from a single question, or include removed subjects.
export function buildTopicEvidence(daily,practice,topics){
 const evidence=new Map();
 const add=(q,selected,record,source)=>{
  if(!record.submittedAt||!q)return;
  const id=String(q.topicId??'');
  if(!topics.has(id)||q.subject&&q.subject!==topics.get(id))return;
  const correctIndex=q.correctIndex;
  if(!Number.isInteger(selected)||!Number.isInteger(correctIndex)||!Array.isArray(q.options)||selected<0||selected>=q.options.length||correctIndex<0||correctIndex>=q.options.length)return;
  const entry=evidence.get(id)||{topicId:id,subject:topics.get(id),answered:0,correct:0,dailyAnswered:0,practiceAnswered:0};
  entry.answered++;entry.correct+=Number(selected===correctIndex);entry[source==='daily'?'dailyAnswered':'practiceAnswered']++;
  evidence.set(id,entry);
 };
 for(const a of daily||[])for(const [i,q] of (a.generatedQuestions||[]).entries()){
  const answer=a.answers?.[i]?.answer;
  const selected=typeof answer==='string'?q.options?.findIndex(o=>typeof o==='string'&&o.trim()===answer.trim()):-1;
  add(q,selected,a,'daily');
 }
 for(const a of practice||[])for(const [i,q] of (a.questions||[]).entries())add(q,a.answers?.[i],a,'practice');
 return new Map([...evidence].map(([id,e])=>[id,{...e,accuracy:Math.round(e.correct/e.answered*100)}]));
}
export const needsPractice=e=>Boolean(e&&e.answered>=3&&e.accuracy<60);
export const evidencePriority=e=>needsPractice(e)?(100-e.accuracy)/10:0;
