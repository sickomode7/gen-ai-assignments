import test, { before } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.GEMINI_API_KEY = "test-key";
const [{ createRubric, createSubmission, draftSubmissionReview, approveReview, listSubmissionReviews }, { default: Rubric }, { default: Submission }, { default: Review }, { llm }] = await Promise.all([
  import("./controllers/reviews.js"),
  import("./models/Rubric.js"),
  import("./models/Submission.js"),
  import("./models/Review.js"),
  import("./services/llm.service.js"),
]);

const rubricId = "507f1f77bcf86cd799439011";
const submissionId = "507f1f77bcf86cd799439012";
const reviewId = "507f1f77bcf86cd799439013";
const rubric = { _id: rubricId, title: "React rubric", assignmentInstructions: "Build a React app", criteria: [{ name: "Functionality", description: "Describe working features" }] };
const submission = { _id: submissionId, rubricId, projectName: "Study tracker", summary: "Goal and progress screens", codeExcerpt: "function App() {}" };
let currentReview;
let reviewWrites = 0;
let modelCalls = 0;
let promptSeen = "";

before(() => {
  Rubric.create = async (value) => ({ _id: rubricId, ...value });
  Rubric.exists = async () => true;
  Rubric.findById = async () => rubric;
  Submission.create = async (value) => ({ _id: submissionId, ...value });
  Submission.findById = async (id) => (id === submissionId ? submission : null);
  Submission.exists = async () => true;
  Submission.findByIdAndUpdate = async () => ({ status: "reviewed" });
  Review.create = async (value) => { reviewWrites += 1; currentReview = { _id: reviewId, status: "draft", ...value, save: async function save() {} }; return currentReview; };
  Review.findById = async () => currentReview;
  Review.find = () => ({ sort: async () => currentReview ? [currentReview] : [] });
  llm.invoke = async (messages) => { modelCalls += 1; promptSeen = messages[1].content; return { text: "Functionality: The summary mentions goal and progress screens. Code behavior is not established by the excerpt." }; };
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

test("rubric validation requires criteria and instructions", async () => {
  assert.equal((await call(createRubric, rubric)).status, 201);
  assert.equal((await call(createRubric, { title: "Empty", criteria: [], assignmentInstructions: "Instructions" })).status, 400);
});

test("submission requires an existing rubric", async () => {
  const valid = await call(createSubmission, { rubricId, projectName: "Study tracker", summary: "Goal and progress screens" });
  assert.equal(valid.status, 201);
  Rubric.exists = async () => false;
  assert.equal((await call(createSubmission, { rubricId, projectName: "Other", summary: "Summary" })).status, 404);
  Rubric.exists = async () => true;
});

test("draft review uses rubric and supplied evidence, and stays pending approval", async () => {
  const result = await call(draftSubmissionReview, {}, { id: submissionId });
  assert.equal(result.status, 201);
  assert.match(promptSeen, /Functionality: Describe working features/);
  assert.match(promptSeen, /Goal and progress screens/);
  assert.match(result.body.draftFeedback, /not established/);
  assert.equal(result.body.status, "draft");
  assert.equal(result.body.finalFeedback, undefined);
});

test("provider failure creates no review", async () => {
  const beforeWrites = reviewWrites;
  llm.invoke = async () => { throw new Error("provider unavailable"); };
  const result = await call(draftSubmissionReview, {}, { id: submissionId });
  assert.equal(result.status, 502);
  assert.equal(reviewWrites, beforeWrites);
  llm.invoke = async () => { modelCalls += 1; return { text: "Evidence summary." }; };
});

test("approval saves edited feedback and rejects a second approval", async () => {
  currentReview = { _id: reviewId, submissionId, status: "draft", draftFeedback: "Draft text", save: async function save() {} };
  const result = await call(approveReview, { finalFeedback: " Instructor edit " }, { id: reviewId });
  assert.equal(result.status, 200);
  assert.equal(result.body.finalFeedback, "Instructor edit");
  assert.equal(result.body.status, "approved");
  assert.equal((await call(approveReview, { finalFeedback: "Again" }, { id: reviewId })).status, 409);
});

test("saved review history is returned after refresh", async () => {
  const result = await call(listSubmissionReviews, {}, { id: submissionId });
  assert.equal(result.status, 200);
  assert.equal(result.body.length, 1);
  assert.equal(result.body[0].status, "approved");
});
