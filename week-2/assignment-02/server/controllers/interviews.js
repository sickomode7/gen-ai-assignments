import mongoose from "mongoose";
import Profile from "../models/InterviewProfile.js";
import PracticeSet from "../models/PracticeSet.js";
import AnswerReview from "../models/AnswerReview.js";
import { makeQuestions, reviewAnswer } from "../services/interview.js";

const text = (value) => typeof value === "string" && !!value.trim();
const badId = (value) => !mongoose.isValidObjectId(value);
function fail(res, error) {
  const status = error.status || (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
  return res.status(status).json({ error: error.status ? error.message : "Request failed" });
}

export async function createProfile(req, res) {
  const { role, experienceLevel, topics } = req.body || {};
  if (!text(role) || !["Beginner", "Intermediate", "Advanced"].includes(experienceLevel) || !Array.isArray(topics) || !topics.length || topics.some((topic) => !text(topic))) {
    return res.status(400).json({ error: "Valid role, experienceLevel and topics are required" });
  }
  try { return res.status(201).json(await Profile.create({ role, experienceLevel, topics })); }
  catch (error) { return fail(res, error); }
}

export async function listProfiles(_req, res) {
  try { return res.json(await Profile.find().sort({ createdAt: -1 })); }
  catch (error) { return fail(res, error); }
}

export async function generatePractice(req, res) {
  const { profileId, questionCount } = req.body || {};
  if (badId(profileId) || !Number.isInteger(questionCount) || questionCount < 1 || questionCount > 10) {
    return res.status(400).json({ error: "profileId and questionCount from 1 to 10 are required" });
  }
  try {
    const profile = await Profile.findById(profileId);
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    const questionsText = await makeQuestions(profile, questionCount);
    return res.status(201).json(await PracticeSet.create({ profileId, questionsText }));
  } catch (error) { return fail(res, error); }
}

export async function createReview(req, res) {
  const { profileId, question, answer } = req.body || {};
  if (badId(profileId) || !text(question) || !text(answer) || question.length > 5000 || answer.length > 20000) {
    return res.status(400).json({ error: "Valid profileId, question and answer are required" });
  }
  try {
    const profile = await Profile.findById(profileId);
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    const feedback = await reviewAnswer(profile, question, answer);
    return res.status(201).json(await AnswerReview.create({ profileId, question, answer, feedback }));
  } catch (error) { return fail(res, error); }
}

export async function listReviews(req, res) {
  if (badId(req.params.id)) return res.status(400).json({ error: "Invalid profile ID" });
  try {
    if (!await Profile.exists({ _id: req.params.id })) return res.status(404).json({ error: "Profile not found" });
    return res.json(await AnswerReview.find({ profileId: req.params.id }).sort({ createdAt: -1 }));
  } catch (error) { return fail(res, error); }
}
