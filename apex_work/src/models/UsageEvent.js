import mongoose from 'mongoose';

export const sources = ['whatsapp','linkedin','school','friend','unknown'];
export const platforms = ['web','android','pwa','unknown'];
export const campaigns = ['jamb','waec','jupeb','unknown'];
const schema = new mongoose.Schema({
  kind:{type:String,required:true,enum:['visit','download','registered','login','logout','workspace','profile','edit']},
  user:{type:mongoose.Schema.Types.ObjectId,ref:'User'},
  consent:Date,
  key:{type:String,required:true,unique:true},
  source:{type:String,enum:sources},
  campaign:{type:String,enum:campaigns},
  platform:{type:String,enum:platforms},
  at:{type:Date,required:true}
},{versionKey:false});
schema.index({at:1},{expireAfterSeconds:90*86400});
schema.index({user:1,kind:1,at:-1});
export default mongoose.model('UsageEvent',schema);
