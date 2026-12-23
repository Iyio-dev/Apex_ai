import mongoose from "mongoose";
const item=new mongoose.Schema({bankId:String,bankDigest:String,bankFamily:String,bankWording:String,text:{type:String,required:true},options:{type:[String],required:true},correctIndex:{type:Number,required:true,min:0,max:3},explanation:String,objective:String,coverageId:String,subject:String,topicName:String,topicId:{type:mongoose.Schema.Types.ObjectId,required:true}},{_id:true});
const schema=new mongoose.Schema({user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},plan:{type:mongoose.Schema.Types.ObjectId,ref:"StudyPlan",required:true},activity:{type:mongoose.Schema.Types.ObjectId},programme:String,mode:{type:String,enum:["objective","revision"],required:true},subject:String,topicName:String,topicId:mongoose.Schema.Types.ObjectId,
 bankMode:Boolean, generationStatus:{type:String,enum:["generating","ready","cancelled"]},
 coverageUnits:[{_id:false,id:String,kind:String,label:String,context:String}],
 generationTopic:{type:mongoose.Schema.Types.Mixed},generationVersion:{type:Number,default:0},
 questions:[item],answers:[Number],score:Number,submittedAt:Date},{timestamps:true});
schema.index({user:1,createdAt:-1});
schema.index({createdAt:-1});
schema.index({user:1,plan:1,activity:1,mode:1},{unique:true,partialFilterExpression:{generationStatus:"generating"}});
schema.index({user:1,submittedAt:-1});
export default mongoose.model("AIPractice",schema);
