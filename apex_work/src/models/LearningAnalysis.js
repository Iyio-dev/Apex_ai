import mongoose from 'mongoose';

// User-owned, validated output only. No raw prompt or duplicated profile text.
const schema = new mongoose.Schema({
  user:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  subjects:[String],
  result:{
    currentPosition:{type:String,required:true},
    difficulties:[String], weakAreas:[String], priorities:[String], missingInformation:[String],
  },
},{timestamps:{createdAt:true,updatedAt:false},versionKey:false});
schema.index({user:1,createdAt:-1});
schema.index({createdAt:1},{expireAfterSeconds:90*24*60*60});
export default mongoose.model('LearningAnalysis',schema);
