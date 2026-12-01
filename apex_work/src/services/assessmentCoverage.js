// Every distinct stored syllabus requirement gets a coverage identifier.
// The model chooses how many questions to write for each group, not a fixed quiz length.
export function coverageUnits(topic) {
 const units=[], seen=new Set();
 const add=(kind,label,context='')=>{
  const text=String(label??'').trim(); if(!text)return;
  const key=`${String(context).trim().toLowerCase()}|${text.toLowerCase()}`;
  if(seen.has(key))return;seen.add(key);
  units.push({id:`C${units.length+1}`,kind,label:text,context:String(context??'')});
 };
 for(const x of topic.objectives||[])add('objective',x);
 for(const x of topic.requiredSkills||[])add('skill',x);
 for(const x of topic.questionTypes||[])add('question type',x);
 for(const sub of topic.subtopics||[]){
  const name=String(sub.name||'').trim();
  const description=[name,sub.description].filter(Boolean).join(': ');
  if(sub.objectives?.length){for(const x of sub.objectives)add('subtopic objective',x,description);}
  else add('subtopic',name,sub.description||'');
 }
 if(!units.length)add('topic',topic.topic||'Topic',topic.description||'');
 return units;
}
export function uncoveredUnits(units,questions){const covered=new Set(questions.map(q=>q.coverageId));return units.filter(u=>!covered.has(u.id));}
export function coverageBatch(units,questions){return uncoveredUnits(units,questions).slice(0,3);}
export const coverageBatchLimit=5;
// Inputs have already passed MCQ validation. Only exact IDs assigned to this batch count.
export function assignCoverage(candidates,batch,previous=[]){
 const byId=new Map(batch.map(u=>[u.id,u]));
 const seen=new Set(previous.map(q=>q.text.trim().toLowerCase()));
 const accepted=[];
 for(const q of candidates){const unit=byId.get(q.objective);const key=q.text.trim().toLowerCase();
  if(!unit||seen.has(key))continue;seen.add(key);
  accepted.push({...q,coverageId:unit.id,objective:unit.context?`${unit.label} (${unit.context})`:unit.label});
 }
 // Prefer at least one per requested unit before accepting extra questions.
 const first=batch.map(u=>accepted.find(q=>q.coverageId===u.id)).filter(Boolean);
 return [...first,...accepted.filter(q=>!first.includes(q))].slice(0,coverageBatchLimit);
}
