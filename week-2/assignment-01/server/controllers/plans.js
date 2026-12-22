import StudyPlan from "../models/StudyPlan.js";
import StudyGoal from "../models/StudyGoal.js";
import mongoose from "mongoose";
import { generateStudyPlan } from "../services/planner.service.js";
import { getPlanDays, MAX_PLAN_LENGTH, validGoalId } from "../services/planRules.js";
export async function listPlans(req,res){
  res.json(await StudyPlan.find().populate("goalId","subject").sort({createdAt:-1}));
}
export async function getPlan(req,res){
  const plan=await StudyPlan.findById(req.params.id).populate("goalId","subject");
  if(!plan)return res.status(404).json({error:"Plan not found"});
  res.json(plan);
}
export async function createPlan(req,res){
  const {goalId,title,generatedPlan,tasks=[]}=req.body;
  if(!await StudyGoal.exists({_id:goalId}))return res.status(404).json({error:"Goal not found"});
  res.status(201).json(await StudyPlan.create({goalId,title,generatedPlan,tasks,source:"manual"}));
}
export async function previewPlan(req, res) {
  const { goalId } = req.body ?? {};
  if (!validGoalId(goalId, mongoose)) return res.status(400).json({ error: "A valid goalId is required" });
  try {
    const goal = await StudyGoal.findById(goalId);
    if (!goal) return res.status(404).json({ error: "Goal not found" });
    let days;
    try { days = getPlanDays(goal.deadline); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const generatedPlan = await generateStudyPlan(goal, days);
    return res.json({ goalId: String(goal._id), days, availableHours: days * goal.hoursPerDay, goalVersion: goal.updatedAt.toISOString(), generatedPlan });
  } catch (error) {
    if (error.name === "StudyPlanGenerationError") return res.status(502).json({ error: error.message });
    console.error("Plan preview failed:", error.name);
    return res.status(500).json({ error: "Could not preview the study plan" });
  }
}
export async function confirmPlan(req, res) {
  const { goalId, goalVersion, generatedPlan } = req.body ?? {};
  if (!validGoalId(goalId, mongoose) || typeof goalVersion !== "string" || !Number.isFinite(Date.parse(goalVersion)) || typeof generatedPlan !== "string" || !generatedPlan.trim() || generatedPlan.length > MAX_PLAN_LENGTH) {
    return res.status(400).json({ error: "Valid goalId, goalVersion and nonempty plan text up to 50,000 characters are required" });
  }
  try {
    const goal = await StudyGoal.findById(goalId);
    if (!goal) return res.status(404).json({ error: "Goal not found" });
    try { getPlanDays(goal.deadline); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    if (goal.updatedAt.toISOString() !== new Date(goalVersion).toISOString()) return res.status(409).json({ error: "This goal changed. Preview it again before confirming." });
    const plan = await StudyPlan.create({ goalId: goal._id, title: `AI Study Plan: ${goal.subject}`.slice(0, 120), generatedPlan: generatedPlan.trim(), source: "ai", tasks: [] });
    return res.status(201).json(plan);
  } catch (error) {
    console.error("Plan confirmation failed:", error.name);
    return res.status(500).json({ error: "Could not save the approved plan" });
  }
}
export async function updatePlan(req,res){
  const {title,generatedPlan,tasks}=req.body;
  const updates=Object.fromEntries(Object.entries({title,generatedPlan,tasks}).filter(([,v])=>v!==undefined));
  const plan=await StudyPlan.findByIdAndUpdate(req.params.id,updates,{new:true,runValidators:true});
  if(!plan)return res.status(404).json({error:"Plan not found"});
  res.json(plan);
}
export async function deletePlan(req,res){
  if(!await StudyPlan.findByIdAndDelete(req.params.id))return res.status(404).json({error:"Plan not found"});
  res.status(204).end();
}
