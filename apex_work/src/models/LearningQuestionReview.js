import mongoose from 'mongoose';

// Original assessment records remain immutable. Editorial changes are separate.
const curated = new mongoose.Schema({
  text: {type: String, required: true, maxlength: 4000},
  options: {type: [String], required: true, validate: v=>v.length===4 && new Set(v.map(s=>s.trim().toLowerCase())).size===4 && v.every(s=>s.trim() && s.length<=1500)},
  correctIndex: {type: Number, required: true, min: 0, max: 3, validate: Number.isInteger},
  explanation: {type: String, required: true, maxlength: 6000},
  objective: {type: String, default: '', maxlength: 1000},
}, {_id:false});
const schema = new mongoose.Schema({
  key: {type: String, required: true, unique: true},
  source: {type: String, enum: ['daily','objective','revision','manual'], required: true},
  subject: String,
  topicId: String,
  topicName: String,
  status: {type: String, enum: ['pending','approved','rejected'], default: 'pending', required: true},
  difficulty: {type: String, enum: ['unrated','easy','medium','hard'], default: 'unrated'},
  tags: {type: [String], default: []},
  notes: {type: String, default: '', maxlength: 1500},
  curated: {type: curated, default: undefined},
  // The reviewer is recorded for accountability, but not returned by the corpus API.
  privacyConfirmed: {type:Boolean,default:false},
  fingerprint: {type:String},
  reviewedBy: {type: mongoose.Schema.Types.ObjectId, ref:'User', required:true, select:false},
  reviewedAt: {type: Date, required:true},
}, {timestamps:true});
schema.index({status:1,reviewedAt:-1});
schema.index({subject:1,status:1});
schema.index({fingerprint:1},{unique:true,partialFilterExpression:{status:"approved",fingerprint:{$type:"string"}}});
export default mongoose.model('LearningQuestionReview',schema);
