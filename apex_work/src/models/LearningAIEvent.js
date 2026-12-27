import mongoose from 'mongoose';

// Operational metadata only: never credentials, prompts, raw responses, or student IDs.
const schema = new mongoose.Schema({
  feature: {type:String, enum:['analysis','overview','plan','questions','topicHelp'], required:true},
  provider: {type:String, enum:['groq','cloudflare','openai','xai','cohere'], required:true},
  model: {type:String, maxlength:160, required:true},
  outcome: {type:String, enum:['success','partial','failure'], required:true},
  durationMs: {type:Number, min:0, required:true},
  httpStatus: {type:Number, min:100, max:599},
  errorCode: {type:String, maxlength:64},
  validationReason: {type:String, maxlength:64},
  requests: {type:Number, min:1, max:2, default:1},
  inputTokens: {type:Number, min:0},
  outputTokens: {type:Number, min:0},
  accepted: {type:Number, min:0},
}, {timestamps:{createdAt:true,updatedAt:false},versionKey:false});
schema.index({createdAt:1},{expireAfterSeconds:90*24*60*60});
schema.index({feature:1,createdAt:-1});
schema.index({provider:1,createdAt:-1});
export default mongoose.model('LearningAIEvent',schema);
