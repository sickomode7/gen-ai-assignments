import mongoose from "mongoose";
const schema=new mongoose.Schema({title:{type:String,required:true,trim:true,maxlength:120},criteria:{type:[{name:{type:String,required:true,trim:true},description:{type:String,required:true,trim:true}}],validate:v=>v.length>0},assignmentInstructions:{type:String,required:true,trim:true,maxlength:10000}},{timestamps:true});
export default mongoose.model("Rubric",schema);
