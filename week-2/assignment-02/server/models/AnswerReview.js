import mongoose from "mongoose";
const schema = new mongoose.Schema({ profileId: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true }, question: { type: String, required: true, maxlength: 5000 }, answer: { type: String, required: true, maxlength: 20000 }, feedback: { type: String, required: true, maxlength: 50000 } }, { timestamps: true });
export default mongoose.model("AnswerReview", schema);
