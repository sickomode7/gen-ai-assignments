import test, { before } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.GEMINI_API_KEY = "test-key";
const [{ createProfile, generatePractice, createReview, listReviews }, { default: Profile }, { default: PracticeSet }, { default: AnswerReview }, { llm }] = await Promise.all([
  import("./controllers/interviews.js"),
  import("./models/InterviewProfile.js"),
  import("./models/PracticeSet.js"),
  import("./models/AnswerReview.js"),
  import("./services/llm.service.js"),
]);

const profileId = "507f1f77bcf86cd799439011";
const profile = { _id: profileId, role: "Frontend Developer", experienceLevel: "Intermediate", topics: ["JavaScript", "React"] };
let modelCalls = 0;
let saves = 0;

before(() => {
  Profile.create = async (value) => ({ _id: profileId, ...value });
  Profile.findById = async (id) => (id === profileId ? profile : null);
  Profile.exists = async () => true;
  PracticeSet.create = async (value) => { saves += 1; return { _id: "set-1", ...value }; };
  AnswerReview.create = async (value) => { saves += 1; return { _id: "review-1", ...value }; };
  AnswerReview.find = () => ({ sort: async () => [{ _id: "review-1", question: "Explain closures", feedback: "Missing lexical scope." }] });
  llm.invoke = async () => { modelCalls += 1; return { text: "1. What is a closure?" }; };
});

async function call(handler, body = {}, params = {}) {
  const result = { status: 200, body: null };
  const res = {
    status(code) { result.status = code; return this; },
    json(value) { result.body = value; return this; },
  };
  await handler({ body, params }, res);
  return result;
}

test("creates valid profile and rejects missing topics", async () => {
  const valid = await call(createProfile, { role: "Frontend Developer", experienceLevel: "Intermediate", topics: ["React"] });
  const invalid = await call(createProfile, { role: "Frontend Developer", experienceLevel: "Intermediate", topics: [] });
  assert.equal(valid.status, 201);
  assert.equal(invalid.status, 400);
});

test("question count is bounded before the model call", async () => {
  const beforeCalls = modelCalls;
  assert.equal((await call(generatePractice, { profileId, questionCount: 0 })).status, 400);
  assert.equal(modelCalls, beforeCalls);
});

test("missing profile returns 404 without a generated record", async () => {
  const beforeSaves = saves;
  assert.equal((await call(generatePractice, { profileId: "507f1f77bcf86cd799439012", questionCount: 5 })).status, 404);
  assert.equal(saves, beforeSaves);
});

test("generates and persists role-specific practice text", async () => {
  const result = await call(generatePractice, { profileId, questionCount: 5 });
  assert.equal(result.status, 201);
  assert.match(result.body.questionsText, /closure/i);
  assert.equal(String(result.body.profileId), profileId);
});

test("provider failures create no practice record", async () => {
  const beforeSaves = saves;
  llm.invoke = async () => { throw new Error("provider unavailable"); };
  const result = await call(generatePractice, { profileId, questionCount: 5 });
  assert.equal(result.status, 502);
  assert.equal(saves, beforeSaves);
  llm.invoke = async () => { modelCalls += 1; return { text: "1. What is a closure?" }; };
});

test("answer feedback is saved and remains available from history", async () => {
  const created = await call(createReview, { profileId, question: "Explain closures", answer: "A function keeps access to lexical scope." });
  const history = await call(listReviews, {}, { id: profileId });
  assert.equal(created.status, 201);
  assert.equal(created.body.question, "Explain closures");
  assert.equal(history.status, 200);
  assert.equal(history.body.length, 1);
});
