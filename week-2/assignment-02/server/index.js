import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import { createProfile, listProfiles, generatePractice, createReview, listReviews } from "./controllers/interviews.js";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "100kb" }));
  app.post("/api/profiles", createProfile);
  app.get("/api/profiles", listProfiles);
  app.post("/api/practice/generate", generatePractice);
  app.post("/api/practice/review", createReview);
  app.get("/api/profiles/:id/reviews", listReviews);
  app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
  return app;
}

if (process.env.NODE_ENV !== "test") {
  await connectDB();
  createApp().listen(process.env.PORT || 8012, () => console.log("Interview workspace listening"));
}

export default createApp();
