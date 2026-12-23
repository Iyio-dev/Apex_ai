const day = 86400000;
// Successive gaps reach days 2, 7, 14 and 30 from the first attempt.
const intervals = [2,5,7,16,30];
const stages = ["Short review","Application","Mixed revision","Retention check","Long-term review"];

// Input is chronological and already excludes assisted, repeated and unverified work.
export function revisionSchedule(rows,now){
  const skills=new Map();
  for(const row of rows){
    const key=JSON.stringify([row.subtopic,row.objective]);
    if(!skills.has(key))skills.set(key,new Map());
    const attempts=skills.get(key);
    if(!attempts.has(row.attempt))attempts.set(row.attempt,[]);
    attempts.get(row.attempt).push(row);
  }
  const checks=[];
  for(const attempts of skills.values()){
    let level=0,dueAt=0;
    for(const batch of attempts.values()){
      const {at}=batch[0];
      const score=batch.filter(r=>r.correct).length/batch.length;
      if(score<0.6){
        level=0;
        dueAt=at+day;
      }else if(!dueAt){
        dueAt=at+intervals[0]*day;
      }else if(at>=dueAt){
        if(score>=0.8)level=Math.min(level+1,intervals.length-1);
        else level=Math.max(0,level-1);
        dueAt=at+intervals[level]*day;
      }
    }
    const {subtopic,objective,bloom,difficulty}=[...attempts.values()].at(-1)[0];
    checks.push({subtopic,objective,bloom,difficulty,dueAt,stage:stages[level]});
  }
  checks.sort((a,b)=>a.dueAt-b.dueAt);
  const dueSkills=checks.filter(c=>c.dueAt<=now);
  return {reviewDue:dueSkills.length>0,dueSkills,nextReview:checks[0]??null,
    reviewDates:[...new Set(checks.map(c=>c.dueAt))]};
}

export function revisionPriority(q,skills){
  const skill=skills.find(s=>s.subtopic===q.metadata.subtopic && s.objective===q.metadata.objective);
  if(!skill)return 0;
  if(skill.stage==="Application")return q.metadata.bloom==="apply"?3:1;
  if(skill.stage==="Mixed revision")return 2;
  return q.metadata.bloom===skill.bloom && q.difficulty===skill.difficulty?3:1;
}
