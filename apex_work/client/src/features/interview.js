// Suggestions use the existing, programme-scoped context. No provider call is needed.
export function interviewProfile(context = {}, goal = "") {
  const profile = context.profile || context;
  const subjects = profile.subjects || [];
  const matches = name => name && goal.toLowerCase().includes(name.toLowerCase());
  const subject = [...subjects].sort((a,b)=>b.length-a.length).find(matches);
  const evidence = new Map((context.practiceEvidence || []).map(item=>[item.topic,item]));
  const topics = (context.topics || context.syllabusTopics || [])
    .filter(topic=>subjects.includes(topic.subject) && (!subject || subject===topic.subject))
    .map(topic=>{
      const record=topic.practiceEvidence || evidence.get(topic.subject+": "+topic.name);
      const score=record?.answered>=3 && Number.isFinite(record.accuracy) ? record : null;
      const weak=topic.weak || profile.weaknesses?.includes(topic.name) || (score && score.accuracy<60);
      const priority=(matches(topic.name)?100:0)+(weak?10:0)+(score?(100-score.accuracy)/100:0)
        +(topic.understanding>0 && topic.understanding<3?3:0);
      return {...topic,score,priority};
    }).sort((a,b)=>b.priority-a.priority);
  const first=topics[0];
  const course=first?.subject || subject || subjects[0] || "my course";
  const focus=(first?.name || course).slice(0,90);
  const today=context.today || new Date().toLocaleDateString("sv-SE",{timeZone:"Africa/Lagos"});
  const exam=profile.examDate?.slice(0,10);
  const budget=Math.floor((profile.weeklyHours ?? 3)*60);
  const minutes=budget>=135?45:budget>=60?30:15;
  return {topics,course,focus,score:first?.score,minutes,budget,deadline:exam>today?exam:""};
}

export function overviewPrompts(context,answers) {
  const goal=answers.goal || "";
  const {focus,course,score,minutes,budget,deadline}=interviewProfile(context,goal);
  const exam=/exam|test|mock|score|%/i.test(goal);
  const catchUp=/catch up|missed|behind|backlog/i.test(goal);
  const task=exam?"prepare for your test":catchUp?"catch up on missed work":"understand this topic";
  const recall=/forget|remember|recall/i.test(answers.biggestObstacle || "");
  const unfinished=context.plans?.some(plan=>plan.skipped>0);
  const target=[...goal.matchAll(/\b(100|[1-9]?\d)\s*%/g)].at(-1)?.[1];
  const sessionCount=Math.min(2,Math.floor(budget/minutes));
  const freeTime=budget<15 ? [
    "I need to make room for study before setting a timetable.",
    "Help me identify a short gap between my commitments.",
    "My timetable changes each week. Give me one task I can fit in."
  ] : [
    sessionCount===2 && !deadline?`Monday and Wednesday only, ${minutes} minutes each.`:`I can fit in one ${minutes}-minute session.`,
    `I can study for ${minutes} minutes on a free evening.`,
    `My timetable changes. Give me a flexible ${Math.min(30,minutes)}-minute task.`
  ];
  const programme=context.profile?.programme==="general_jupeb"?"JUPEB":context.profile?.programme?.replaceAll("_"," ").toUpperCase();
  const timing=/tim(e|ed)|clock/i.test(answers.biggestObstacle || "");
  const corrections=/skip corrections|mistakes|correction/i.test(answers.currentHabits || "");
  return {
    goal:{
      question:`What do you want to achieve in ${programme || "your programme"}? Include a topic, target or deadline if you have one.`,
      options:[
        `I want to prepare for my ${course} test${deadline?" by "+deadline:""} and aim for 80%.`,
        `I want to catch up on ${focus} and check what I can explain without notes.`,
        score && Number.isInteger(score.correct) && score.accuracy<100
          ? `I want to improve on ${focus}. I answered ${score.correct} of ${score.answered} questions correctly.`
          : `I want to solve questions on ${focus} independently.`
      ]
    },
    biggestObstacle:{
      question:`What makes it hard to ${task}? Think about your last attempt at ${focus}.`,
      options:[
        exam?"I lose time deciding how to start exam questions.":catchUp?"I need help choosing which missed lessons to tackle first.":"I struggle to apply an example to a new question.",
        `I forget the key ideas in ${focus} after studying.`,
        unfinished?"I want to fit skipped sessions back into my week.":"I only have a few minutes. What should I do first?"
      ]
    },
    currentHabits:{
      question:recall?`How do you check what you remember about ${focus} the next day?`:timing?`How do you divide your time between solving and checking ${focus} questions?`:`When you study ${focus}, what helps and what slows you down?`,
      options:[
        recall?"I use flashcards but rarely come back to the difficult ones.":"I review examples but rarely try a fresh question alone.",
        exam?"I time my practice but often skip corrections.":"I summarise each lesson and check my notes afterwards.",
        "I am still figuring out which method works for me."
      ]
    },
    availableTime:{
      question:`When can you ${task}${exam && deadline?" before "+deadline:" this week"}? Include any days to avoid.`,
      options:freeTime
    },
    preferredSupport:{
      question:`What would help you ${task} with the time you chose?`,
      options:[
        exam?`Give me timed practice on ${focus} and a readiness check${target?" for "+target+"%":""}.`:catchUp?`Break ${focus} into missed lessons and give me a catch-up checklist.`:`Explain ${focus} with one worked example and one independent task.`,
        recall?"Give me short recall drills and a review schedule.":corrections?"Build in a correction break and show me how to track repeated errors.":"Show me how to identify and correct mistakes.",
        /flexible/i.test(answers.availableTime || "")?"Give me a short task I can pause and resume.":"Give me a minute-by-minute routine with a self-check."
      ]
    }
  };
}

export function plannerPrompts(form,topics) {
  const exam=/test|exam/i.test(form.academicGoal);
  const catchUp=/missed/i.test(form.academicGoal);
  const project=/assignment|project/i.test(form.academicGoal);
  const selected=topics.find(t=>t.id===form.focusTopicIds[0]);
  const focus=(selected?.name || form.focusSubjects.join(", ") || "my selected topics").slice(0,100);
  const task=exam?"prepare for your exam":catchUp?"catch up on missed lessons":project?"finish your assignment":"make steady progress";
  const practice=form.learningObstacle.includes("Struggle with practice questions");
  return {
    obstacle:`What makes it difficult to ${task}?`,
    topics:exam?"Which topics will be tested? Pick the most important one first.":catchUp?"Which lessons did you miss or leave unfinished?":project?"Which topics does your assignment cover?":"Which subjects and topics should come first?",
    confidence:practice?"Where do you get stuck when you practise on your own?":catchUp?"How much of the missed material have you already covered?":"How comfortable are you with the topics you selected?",
    format:`How would you like to plan your time to ${task}?`,
    notes:[
      exam?`Give me timed exam questions on ${focus} and help me review my mistakes.`:catchUp?`Start with the foundations of ${focus} and build up one lesson at a time.`:project?`Break the work on ${focus} into milestones with time to review.`:`Break ${focus} into small goals and show me how to check each one.`,
      practice || form.topicSituation.includes("struggle")?`Walk me through one example on ${focus}, then let me solve another without hints.`:`Help me recall the key ideas in ${focus} without notes.`,
      `Use the last ${Math.min(10,Math.floor(form.minutesPerDay/3))} minutes to mark my work and retry a missed question.`
    ]
  };
}
