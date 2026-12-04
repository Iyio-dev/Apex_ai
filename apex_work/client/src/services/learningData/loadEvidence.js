import Assessment from '../../models/Assessment.js';
import AIPractice from '../../models/AIPractice.js';
import {buildTopicEvidence} from './topicEvidence.js';

// Bounded reads, no raw student answers are sent to the provider. Missing history
// must never prevent a student from generating a plan or assessment.
export async function loadTopicEvidence(user,topics){
 if(!topics.size)return new Map();
 try{
  const filter={user,submittedAt:{$exists:true,$ne:null}};
  const [daily,practice]=await Promise.all([
   Assessment.find(filter).select('generatedQuestions.topicId generatedQuestions.subject generatedQuestions.options generatedQuestions.correctIndex answers.answer submittedAt').sort({submittedAt:-1}).limit(20).lean(),
   AIPractice.find(filter).select('questions.topicId questions.subject questions.options questions.correctIndex answers submittedAt').sort({submittedAt:-1}).limit(20).lean()
  ]);
  return buildTopicEvidence(daily,practice,topics);
 }catch{console.warn('Learning evidence unavailable; using profile and syllabus');return new Map();}
}
