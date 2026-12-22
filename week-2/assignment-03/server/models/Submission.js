import mongoose from "mongoose";
const schema=new mongoose.Schema({rubricId:{type:mongoose.Schema.Types.ObjectId,ref:"Rubric",required:true},projectName:{type:String,required:true,trim:true,maxlength:120},summary:{type:String,required:true,trim:true,maxlength:20000},codeExcerpt:{type:String,default:"",maxlength:30000},status:{type:String,enum:["pending","reviewed"],default:"pending"}},{timestamps:true});
export default mongoose.model("Submission",schema);
