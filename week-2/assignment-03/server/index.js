import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import { createRubric, listRubrics, createSubmission, listSubmissions, draftSubmissionReview, approveReview, listSubmissionReviews } from "./controllers/reviews.js";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "100kb" }));
  app.post("/api/rubrics", createRubric);
  app.get("/api/rubrics", listRubrics);
  app.post("/api/submissions", createSubmission);
  app.get("/api/submissions", listSubmissions);
  app.post("/api/submissions/:id/reviews", draftSubmissionReview);
  app.patch("/api/reviews/:id/approve", approveReview);
  app.get("/api/submissions/:id/reviews", listSubmissionReviews);
  app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
  return app;
}

if (process.env.NODE_ENV !== "test") {
  await connectDB();
  createApp().listen(process.env.PORT || 8013, () => console.log("Review dashboard listening"));
}

export default createApp();
