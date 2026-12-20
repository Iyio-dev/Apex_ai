import {DEFAULT_PROGRAMME,programmeLabel} from "./programmePolicy.js";

export function dailyReview(a){
 if(!a.submittedAt)return [];
 return (a.generatedQuestions||[]).map((q,i)=>({question:String(i),subject:q.subject,topic:q.topic,text:q.text,options:q.options,answer:a.answers?.[i]?.answer??null,correct:a.answers?.[i]?.correct??null,correctAnswer:q.options?.[q.correctIndex],explanation:q.explanation}));
}
export function publicDaily(a){const questions=a.generatedQuestions||[];return {day:a.day,programme:programmeLabel(a.programme??DEFAULT_PROGRAMME),submitted:!!a.submittedAt,submittedAt:a.submittedAt,score:a.submittedAt?a.score:undefined,total:questions.length||a.questionIds?.length||0,questions:a.submittedAt?[]:questions.map((q,i)=>({_id:String(i),subject:q.subject,topic:q.topic,text:q.text,options:q.options})),...(a.submittedAt?{review:dailyReview(a)}:{})};}
