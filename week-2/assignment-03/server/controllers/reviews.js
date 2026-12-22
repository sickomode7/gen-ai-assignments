import mongoose from "mongoose";
import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import Review from "../models/Review.js";
import { draftReview } from "../services/reviewer.js";

const text = (value) => typeof value === "string" && !!value.trim();
const badId = (value) => !mongoose.isValidObjectId(value);
function fail(res, error) {
  const status = error.status || (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
  return res.status(status).json({ error: error.status ? error.message : "Request failed" });
}

export async function createRubric(req, res) {
  const { title, criteria, assignmentInstructions } = req.body || {};
  if (!text(title) || title.length > 120 || !Array.isArray(criteria) || !criteria.length || criteria.some((item) => !text(item?.name) || !text(item?.description)) || !text(assignmentInstructions)) {
    return res.status(400).json({ error: "Title, criteria and assignmentInstructions are required" });
  }
  try { return res.status(201).json(await Rubric.create({ title, criteria, assignmentInstructions })); }
  catch (error) { return fail(res, error); }
}

export async function listRubrics(_req, res) {
  try { return res.json(await Rubric.find().sort({ createdAt: -1 })); }
  catch (error) { return fail(res, error); }
}

export async function createSubmission(req, res) {
  const { rubricId, projectName, summary, codeExcerpt = "" } = req.body || {};
  if (badId(rubricId) || !text(projectName) || !text(summary) || typeof codeExcerpt !== "string" || summary.length > 20000 || codeExcerpt.length > 30000) {
    return res.status(400).json({ error: "Valid rubricId, projectName and summary are required" });
  }
  try {
    if (!await Rubric.exists({ _id: rubricId })) return res.status(404).json({ error: "Rubric not found" });
    return res.status(201).json(await Submission.create({ rubricId, projectName, summary, codeExcerpt }));
  } catch (error) { return fail(res, error); }
}

export async function listSubmissions(_req, res) {
  try { return res.json(await Submission.find().populate("rubricId", "title").sort({ createdAt: -1 })); }
  catch (error) { return fail(res, error); }
}

export async function draftSubmissionReview(req, res) {
  const { id } = req.params;
  if (badId(id)) return res.status(400).json({ error: "Invalid submission ID" });
  try {
    const submission = await Submission.findById(id);
    if (!submission) return res.status(404).json({ error: "Submission not found" });
    const rubric = await Rubric.findById(submission.rubricId);
    if (!rubric) return res.status(404).json({ error: "Rubric not found" });
    const draftFeedback = await draftReview(submission, rubric);
    return res.status(201).json(await Review.create({ submissionId: submission._id, draftFeedback }));
  } catch (error) { return fail(res, error); }
}

export async function approveReview(req, res) {
  const { id } = req.params;
  const { finalFeedback } = req.body || {};
  if (badId(id) || !text(finalFeedback) || finalFeedback.length > 50000) {
    return res.status(400).json({ error: "Valid review ID and finalFeedback are required" });
  }
  try {
    const review = await Review.findById(id);
    if (!review) return res.status(404).json({ error: "Review not found" });
    if (review.status === "approved") return res.status(409).json({ error: "Review is already approved" });
    review.finalFeedback = finalFeedback.trim();
    review.status = "approved";
    review.approvedAt = new Date();
    await review.save();
    await Submission.findByIdAndUpdate(review.submissionId, { status: "reviewed" });
    return res.json(review);
  } catch (error) { return fail(res, error); }
}

export async function listSubmissionReviews(req, res) {
  const { id } = req.params;
  if (badId(id)) return res.status(400).json({ error: "Invalid submission ID" });
  try {
    if (!await Submission.exists({ _id: id })) return res.status(404).json({ error: "Submission not found" });
    return res.json(await Review.find({ submissionId: id }).sort({ createdAt: -1 }));
  } catch (error) { return fail(res, error); }
}
