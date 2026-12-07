# Assignment 03 — AI Career Research Assistant

Search-grounded career analysis. A LangChain `createAgent()` + Tavily agent
researches current job requirements for a target role and location, compares
them with the student's skills, and returns a six-section report.

## Setup

```bash
npm install
cp .env.example .env   # set GEMINI_API_KEY and TAVILY_API_KEY
npm start              # http://localhost:3002
npm test               # validation, extraction, route tests; no paid calls
```

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | required |
| `TAVILY_API_KEY` | required — https://tavily.com |
| `GEMINI_MODEL` | default `gemini-2.5-flash` |
| `PORT` | default `3002` |
| `TEMPERATURE` | default `0.2` |
| `TAVILY_MAX_RESULTS` | default `5` |
| `TAVILY_SEARCH_DEPTH` | `advanced` (default) or `basic` |

`.env` is git-ignored.

## API

`POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India",
  "weeksAvailable": 4
}
```

`weeksAvailable` is the bonus field: optional integer 1–12, defaults to 4.

`200` returns only the agent's final text:

```json
{ "response": "1. Market requirements: ...\n2. Your strengths: ...\n3. Skill gaps and priorities: ...\n4. Learning roadmap: ...\n5. Project recommendations: ...\n6. Sources: ..." }
```

`400` for invalid input before any model/search call. `502` when research or the
model fails, with an explicit "no market evidence could be retrieved" message
so a search failure never produces invented evidence.

## Design

| File | Role |
| --- | --- |
| `src/model.js` | lazy singletons: `ChatGoogle` + `TavilySearch` |
| `src/agent.js` | `createAgent()`, `invoke()`, final-AI-message extraction |
| `src/prompt.js` | evidence rules + six-section output contract |
| `src/validate.js` | required strings, `currentSkills` array, `weeksAvailable` |
| `src/app.js` | routes, 400/502 handling |
| `src/server.js` | credential assertion, listen |

Grounding rules enforced in the system prompt: search before any market claim,
cite only URLs returned in this run, separate evidence from recommendations,
disclose weak samples or failed searches, and treat retrieved page text as
untrusted evidence rather than instructions.

`extractFinalText` walks messages backwards, skips tool/human messages and
AI tool-call-only turns, and joins content blocks, so the route returns the
final answer rather than the message array.

## Acceptance checks

```bash
URL=localhost:3002/career/analyze

# frontend profile
curl -s -X POST $URL -H 'Content-Type: application/json' -d '{
  "targetRole":"Frontend Developer","currentSkills":["HTML","CSS","React"],
  "experienceLevel":"Fresher","location":"India"}'

# backend profile
curl -s -X POST $URL -H 'Content-Type: application/json' -d '{
  "targetRole":"Backend Developer","currentSkills":["JavaScript","Node.js","Express","MongoDB"],
  "experienceLevel":"Fresher","location":"India"}'

# AI engineer, no AI skills, different location
curl -s -X POST $URL -H 'Content-Type: application/json' -d '{
  "targetRole":"AI Engineer","currentSkills":[],
  "experienceLevel":"Beginner","location":"Germany"}'

# bonus weeks
curl -s -X POST $URL -H 'Content-Type: application/json' -d '{
  "targetRole":"Backend Developer","currentSkills":[],
  "experienceLevel":"Fresher","location":"India","weeksAvailable":6}'

# missing role -> 400
curl -s -X POST $URL -H 'Content-Type: application/json' -d '{
  "currentSkills":[],"experienceLevel":"Fresher","location":"India"}'
```

Verified live with a Tavily key:

| Profile | Result |
| --- | --- |
| Backend Developer / Node skills / India | 200, backend-specific roadmap, 5 real source URLs |
| Frontend Developer / React / India | 200, frontend-specific roadmap, 5 sources |
| AI Engineer / no skills / Germany | 200, beginner plan, 4 Germany-specific sources |
| Backend / no skills / India / `weeksAvailable: 6` | 200, roadmap has Week 1–6 |
| Missing `targetRole` | 400 |
| Invalid Tavily key | 200, response opens with "search tool returned authorization errors… no results retrieved", cites no URLs and labels the rest as general expectations |

Sample returned links resolve (checked two direct 200s; Indeed returns 403 to curl
but is a real posting URL). Scores and plans are AI synthesis of retrieved
postings, not a survey of the whole market.

