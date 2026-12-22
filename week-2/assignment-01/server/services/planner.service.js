import { llm } from "./llm.service.js";

import {
  STUDY_PLANNER_SYSTEM_PROMPT,
  buildStudyPlannerPrompt,
} from "../prompts/PlanGenerationPrompt.js";

export async function generateStudyPlan(goal, days) {

  // Step 1 — Build the dynamic user prompt
  const prompt = buildStudyPlannerPrompt(goal, days);


  // Step 2 — Prepare messages
  const messages = [
    {
      role: "system",
      content: STUDY_PLANNER_SYSTEM_PROMPT,
    },
    {
      role: "user",
      content: prompt,
    },
  ];

  // Step 3 — Invoke the LLM
  let result;
  try { result = await llm.invoke(messages); }
  catch (cause) {
    const error = new Error("The study plan model request failed");
    error.name = "StudyPlanGenerationError";
    error.cause = cause;
    throw error;
  }

  // Step 4 — Extract AI response
  const generatedPlan = typeof result.text === "string" ? result.text.trim() : "";

  // Step 5 — Validate AI response
  if (!generatedPlan) {
    const error = new Error("AI returned an empty study plan");
    error.name = "StudyPlanGenerationError";
    throw error;
  }

  // Step 6 — Return the generated plan
  return generatedPlan;
}
