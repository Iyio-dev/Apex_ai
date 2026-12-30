import mongoose from 'mongoose';

// One final outcome per router call, separate from individual provider attempts.
const schema=new mongoose.Schema({
  feature:{type:String,enum:['analysis','overview','plan','questions','topicHelp'],required:true},
  outcome:{type:String,enum:['success','partial','failure'],required:true},
  attempts:{type:Number,min:0,required:true},
  durationMs:{type:Number,min:0,required:true}
},{strict:'throw',versionKey:false,timestamps:{createdAt:true,updatedAt:false}});
schema.index({createdAt:1},{expireAfterSeconds:90*86400});
export default mongoose.model('AICall',schema);
