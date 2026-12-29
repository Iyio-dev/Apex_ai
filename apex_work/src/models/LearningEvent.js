import mongoose from 'mongoose';

export const features=['daily','practice','revision','topic','plan','session','overview','chat','help','syllabus','progress','history','reminder'];
export const actions=['requested','ready','started','paused','resumed','submitted','failed','submissionFailed','created','generated','opened','edited','deleted','scheduled','partial','skipped','completed','reopened','rescheduled','delivered','helpful','unhelpful','saved','recovered'];
const schema=new mongoose.Schema({
  user:{type:mongoose.Schema.Types.ObjectId,required:true},
  programme:{type:String,enum:['general_jupeb','oau_jupeb','jamb_waec','unknown']},
  consent:{type:Date,required:true},
  feature:{type:String,enum:features,required:true},
  action:{type:String,enum:actions,required:true},
  target:{type:String,maxlength:80,required:true},
  key:{type:String,unique:true,required:true},
  at:{type:Date,required:true}
},{versionKey:false,strict:'throw'});
schema.index({at:1},{expireAfterSeconds:90*86400});
schema.index({user:1,feature:1,target:1,action:1});
export default mongoose.model('LearningEvent',schema);
