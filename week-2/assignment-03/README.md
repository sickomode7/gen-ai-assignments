# Assignment 03 — Project Submission Review Dashboard

This dashboard stores rubrics and synthetic submission evidence, generates an AI draft, then lets an instructor edit and approve the final feedback. The model is told it cannot claim to run code or inspect outside repositories.

## Run

Copy `server/.env.example` to `server/.env`, set `MONGO_URI` and `GEMINI_API_KEY`, then run `npm install && npm run dev` in `server` and `npm install && npm run dev` in `client`. API defaults to port 8013; Vite uses 5175.

## API

- `POST /api/rubrics`, `GET /api/rubrics` create/list rubrics.
- `POST /api/submissions`, `GET /api/submissions` create/list synthetic evidence.
- `POST /api/submissions/:id/reviews` creates a draft only after a nonempty model response.
- `PATCH /api/reviews/:id/approve` saves instructor-edited `finalFeedback`; repeat approval returns 409.
- `GET /api/submissions/:id/reviews` returns both drafts and approvals.

Malformed input returns 400, missing references 404, repeat approval 409, model failures 502, and database errors 500. The reviewer can summarize only supplied evidence; rubric and state transitions are enforced in application code.

Run `npm test` from `server` for rubric/submission validation, evidence-grounded draft generation, provider failure without a write, approval, duplicate approval and review history. The tests stub persistence and model calls; use local MongoDB and a Gemini key for a live integration run.
