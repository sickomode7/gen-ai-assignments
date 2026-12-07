# Assignment 04 — AI University Helpdesk Agent

Express + LangChain agent that answers policy questions using one custom tool
over the fictional university data. No general web search.

## Setup

```bash
npm install
cp .env.example .env   # set GEMINI_API_KEY
npm start              # http://localhost:3004
npm test
```

| Variable | Default |
| --- | --- |
| `GEMINI_API_KEY` | required |
| `GEMINI_MODEL` | `gemini-2.5-flash` |
| `PORT` | `3004` |
| `TEMPERATURE` | `0` |

## API

`POST /helpdesk/chat`

```json
{ "prompt": "What happens if my attendance is 70%?" }
```

`200`:

```json
{ "response": "Your attendance must be at least 75%. Since your attendance is 70%, it is not enough to meet the university requirement." }
```

`400` for a missing/blank/non-string prompt or malformed JSON. `502` for model
failures. Only the agent's final text is returned.

## Tool

`get_university_information(topic: string)` — Zod-validated, defined in
`src/tool.js`. It calls `findUniversityInformation` (`src/universityInfo.js`),
which normalizes case, punctuation and repeated spaces, resolves a small set of
paraphrases (`exam dates` → examination, `fee payment` → fees, `library hours`
→ library), then matches exactly or by containment.

Unknown topics return `No information found...` plus the available topic list,
so the agent can correct a bad topic instead of guessing. Every invocation logs:

```
[tool] get_university_information topic="fees" -> fees
```

## Agent rules

The system prompt lists only topic names, never policy text. It requires a tool
call before any policy claim, one call per topic for multi-part questions, and
an explicit unavailable answer when lookup fails. It also forbids inventing
penalties, holds or approvals, and requires "eligible to apply" (not
"guaranteed") for scholarships.

## Acceptance results (live)

| Prompt | Response |
| --- | --- |
| Can I enter the library at 9 PM? | Yes, open until 10 PM |
| When must I pay fees? | December 5 |
| Is 70% attendance enough? | No, minimum is 75% |
| When are exams and fees due? | December 15; December 5 — two tool calls |
| What is the hostel Wi-Fi password? | University has not provided that information |
| Guaranteed scholarship with 9.2 CGPA? | Eligible to apply, not guaranteed |

Tool log from the same run shows `library`, `attendance`, `examination` + `fees`
separately, `hostel Wi-Fi password -> not found`, and `scholarships ->
scholarship`. First pass invented "administrative holds" for late fees; the
prompt now bans consequences the tool did not state, and the rerun returns only
the deadline.

`npm test`: 13/13 — lookup normalization/paraphrases/unknown, tool output,
Zod type rejection, route 400/502 paths, final-message extraction.
