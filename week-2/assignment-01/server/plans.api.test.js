import test, { before } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.GEMINI_API_KEY = "test-key";
const [{ previewPlan, confirmPlan }, { default: StudyGoal }, { default: StudyPlan }, { llm }] = await Promise.all([
  import("./controllers/plans.js"),
  import("./models/StudyGoal.js"),
  import("./models/StudyPlan.js"),
  import("./services/llm.service.js"),
]);

let goal;
let modelCalls = 0;
let saves = 0;

before(async () => {
  goal = makeGoal(4);
  StudyGoal.findById = async (id) => (id === String(goal._id) ? goal : null);
  StudyPlan.create = async (draft) => {
    saves += 1;
    return { _id: "plan-1", ...draft, source: draft.source };
  };
  llm.invoke = async () => {
    modelCalls += 1;
    return { text: "Day 1: Hooks practice and review." };
  };
});

function makeGoal(offsetDays) {
  const now = new Date();
  const deadline = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays, 12));
  return {
    _id: "507f1f77bcf86cd799439011",
    subject: "React",
    topics: ["Hooks", "Routing", "Redux"],
    deadline,
    hoursPerDay: 1.5,
    proficiency: "Beginner",
    updatedAt: new Date("2026-12-23T12:00:00.000Z"),
  };
}

async function invoke(handler, body) {
  const result = { status: 200, body: null };
  const res = {
    status(code) { result.status = code; return this; },
    json(value) { result.body = value; return this; },
  };
  await handler({ body }, res);
  return result;
}

test("preview uses saved goal limits and does not save", async () => {
  const beforeSaves = saves;
  const result = await invoke(previewPlan, { goalId: String(goal._id), hoursPerDay: 99 });
  assert.equal(result.status, 200);
  assert.equal(result.body.days, 5);
  assert.equal(result.body.availableHours, 7.5);
  assert.equal(result.body.goalVersion, goal.updatedAt.toISOString());
  assert.equal(saves, beforeSaves);
});

test("preview for a deadline today returns one day", async () => {
  goal = makeGoal(0);
  const result = await invoke(previewPlan, { goalId: String(goal._id) });
  assert.equal(result.status, 200);
  assert.equal(result.body.days, 1);
});

test("past and over-30-day deadlines fail before model invocation", async () => {
  const beforeCalls = modelCalls;
  goal = makeGoal(-1);
  assert.equal((await invoke(previewPlan, { goalId: String(goal._id) })).status, 400);
  goal = makeGoal(30);
  assert.equal((await invoke(previewPlan, { goalId: String(goal._id) })).status, 400);
  assert.equal(modelCalls, beforeCalls);
  goal = makeGoal(4);
});

test("invalid and unknown goal IDs return 400 and 404", async () => {
  assert.equal((await invoke(previewPlan, { goalId: "bad" })).status, 400);
  assert.equal((await invoke(previewPlan, { goalId: "507f1f77bcf86cd799439012" })).status, 404);
});

test("confirm rejects a stale goal and saves an approved draft once", async () => {
  const beforeSaves = saves;
  const body = { goalId: String(goal._id), goalVersion: goal.updatedAt.toISOString(), generatedPlan: " Student edited draft " };
  goal.updatedAt = new Date("2026-12-24T12:00:00.000Z");
  assert.equal((await invoke(confirmPlan, body)).status, 409);
  body.goalVersion = goal.updatedAt.toISOString();
  const result = await invoke(confirmPlan, body);
  assert.equal(result.status, 201);
  assert.equal(result.body.source, "ai");
  assert.equal(String(result.body.goalId), String(goal._id));
  assert.equal(result.body.generatedPlan, "Student edited draft");
  assert.equal(saves, beforeSaves + 1);
});

test("empty model output returns 502 and creates no plan", async () => {
  const beforeSaves = saves;
  llm.invoke = async () => ({ text: "  " });
  const result = await invoke(previewPlan, { goalId: String(goal._id) });
  assert.equal(result.status, 502);
  assert.equal(saves, beforeSaves);
});

test("confirmation rejects blank and oversized drafts", async () => {
  const common = { goalId: String(goal._id), goalVersion: goal.updatedAt.toISOString() };
  assert.equal((await invoke(confirmPlan, { ...common, generatedPlan: " " })).status, 400);
  assert.equal((await invoke(confirmPlan, { ...common, generatedPlan: "x".repeat(50001) })).status, 400);
});
