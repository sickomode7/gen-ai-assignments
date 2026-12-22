# Assignment 01 — Personalized AI Study Plan

StudyPilot adds a two-step plan flow. Preview calls the existing LangChain planner and never writes to MongoDB. The student can edit that draft and save it with Confirm; confirmation does not call Gemini again.

## Run

Copy `server/.env.example` to `server/.env` and set `MONGO_URI` and `GEMINI_API_KEY`. Start the API with `cd server && npm install && npm run dev`, then the UI with `cd client && npm install && npm run dev`. The API defaults to port 8006 and Vite to 5173.

To create the synthetic React goal, run `cd server && npm run seed`. It creates Hooks, Routing and Redux with 1.5 hours/day, Beginner proficiency, and a deadline four UTC calendar days ahead.

## API

- `POST /api/plans/preview` `{ "goalId": "..." }` returns `goalId`, inclusive `days`, `availableHours`, `goalVersion`, and editable `generatedPlan`. No plan record is created.
- `POST /api/plans/confirm` `{ "goalId": "...", "goalVersion": "...", "generatedPlan": "..." }` saves the student's approved draft as an AI sourced StudyPlan (201).
- Past deadlines or plans over 30 days and malformed input return 400; missing goals 404; stale versions 409; model errors or empty output 502; database errors 500.

The tests cover inclusive UTC dates, the 30-day bound, preview without writes, invalid and unknown IDs, stale goal versions, confirm persistence, and blank/oversized drafts. They stub MongoDB model calls and Gemini, so they exercise controller behavior without requiring a database or API key. Run `npm test` from `server`. JavaScript enforces date and budget bounds; prompt wording guides the model but cannot guarantee its arithmetic, so inspect generated allocations before relying on them. Model output is a draft, not verified evidence.
