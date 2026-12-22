import mongoose from "mongoose";
const schema = new mongoose.Schema({ profileId: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true }, questionsText: { type: String, required: true, maxlength: 50000 } }, { timestamps: true });
export default mongoose.model("PracticeSet", schema);
