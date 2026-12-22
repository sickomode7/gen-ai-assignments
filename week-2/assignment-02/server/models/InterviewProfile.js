import mongoose from "mongoose";
const schema = new mongoose.Schema({ role: { type: String, required: true, trim: true, maxlength: 120 }, experienceLevel: { type: String, enum: ["Beginner", "Intermediate", "Advanced"], required: true }, topics: { type: [String], required: true, validate: v => v.length > 0 && v.every(x => x.trim()) } }, { timestamps: true });
export default mongoose.model("InterviewProfile", schema);
