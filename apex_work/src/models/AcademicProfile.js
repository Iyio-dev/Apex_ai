import mongoose from "mongoose";
import {validSubjectCount,SUBJECT_COUNT_MESSAGE} from "../services/subjectPolicy.js";
import { DEFAULT_PROGRAMME } from "../services/programmePolicy.js";
const schema = new mongoose.Schema({firstValidAt:{type:Date,select:false},user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,unique:true},programme:{type:String,default:DEFAULT_PROGRAMME},subjects:{type:[String],validate:{validator:validSubjectCount,message:SUBJECT_COUNT_MESSAGE},default:[]},goal:{type:String,default:"Prepare for my examinations"},examDate:Date,weeklyHours:{type:Number,min:0,max:168,default:10},strengths:[String],weaknesses:[String]},{timestamps:true});
export default mongoose.model("AcademicProfile",schema);
