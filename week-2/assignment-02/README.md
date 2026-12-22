# Assignment 02 — Interview Preparation Workspace

A small React and Express app stores interview profiles, generates question sets, evaluates answers, and saves review history. Each model call receives the saved profile explicitly; the model has no conversation memory.

## Run

Copy `server/.env.example` to `server/.env`, set `MONGO_URI` and `GEMINI_API_KEY`, then run `npm install && npm run dev` in `server` and `npm install && npm run dev` in `client`. API port defaults to 8012; Vite uses 5174.

## API

- `POST /api/profiles` and `GET /api/profiles` create and list validated profiles.
- `POST /api/practice/generate` accepts `{profileId, questionCount}` (1–10) and saves nonempty questions.
- `POST /api/practice/review` accepts `{profileId, question, answer}` and saves successful feedback.
- `GET /api/profiles/:id/reviews` returns saved feedback.

Invalid fields return 400, missing profiles 404, model failures 502, and database errors 500. No practice or review record is saved until a nonempty model response is received.

Run `npm test` from `server` for the profile, count-bound, missing-profile, saved-question, provider-failure, feedback and history scenarios. The tests stub persistence and model calls; use local MongoDB and a Gemini key for a live integration run.
