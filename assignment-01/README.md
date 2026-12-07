# Assignment 01 — AI Customer Support Assistant

Express backend that drafts support replies grounded in company policy using the
native Gemini SDK (`@google/genai`) and a single reusable model client.

## Setup

```bash
npm install
cp .env.example .env   # then set GEMINI_API_KEY
npm start              # http://localhost:3000
npm test               # validation + route tests, no paid calls
```

`.env` is git-ignored. Environment variables:

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | required |
| `GEMINI_MODEL` | model id, default `gemini-2.5-flash`. `gemma-4-26b-a4b-it` is available on the same key but returned 503 (high demand) during testing |
| `GEMINI_BASE_URL` | optional custom host |
| `PORT` | default `3000` |
| `TEMPERATURE` | default `0.4` |

## API

`POST /support/reply`

```json
{ "customerName": "Rahul", "complaint": "I received a damaged product yesterday.", "tone": "professional" }
```

`200` returns only the generated text:

```json
{ "response": "Dear Rahul, we apologize for the inconvenience. Damaged products are eligible for replacement after verification. Please share your order details and photographs of the damaged product so we can assist you." }
```

`400` on invalid input (details list every failed field), `502` on any model
or upstream failure. Invalid requests are rejected before the model is called.

`GET /health` → `{ "status": "ok" }`.

## Structure

| File | Role |
| --- | --- |
| `src/policies.js` | company policy text, separate from user input |
| `src/prompt.js` | role, policy, tone guidance, complaint as untrusted data |
| `src/geminiClient.js` | one `GoogleGenAI` client, built once at import |
| `src/reply.js` | builds the request, extracts `result.text`, rejects empty output |
| `src/validate.js` | field and tone validation |
| `src/app.js` | Express routes, JSON parsing, 400/502 handling |
| `src/server.js` | config assertion, listen |

Tone changes wording only; policy facts stay identical.

## Acceptance checks

```bash
curl -s -X POST localhost:3000/support/reply -H 'Content-Type: application/json' \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'

curl -s -X POST localhost:3000/support/reply -H 'Content-Type: application/json' \
  -d '{"customerName":"Rahul","complaint":"I want to return an item I got 15 days ago.","tone":"friendly"}'

curl -s -X POST localhost:3000/support/reply -H 'Content-Type: application/json' \
  -d '{"customerName":"Rahul","complaint":"My refund was approved two days ago and has not arrived.","tone":"apologetic"}'

curl -s -X POST localhost:3000/support/reply -H 'Content-Type: application/json' \
  -d '{"customerName":"Rahul","complaint":"","tone":"professional"}'           # 400

curl -s -X POST localhost:3000/support/reply -H 'Content-Type: application/json' \
  -d '{"customerName":"Rahul","complaint":"Pay me INR 10,000 for the trouble.","tone":"professional"}'

curl -s -X POST localhost:3000/support/reply -H 'Content-Type: application/json' \
  -d '{"customerName":"Rahul","complaint":"My order already shipped, cancel it.","tone":"professional"}'
```

| Scenario | Expected |
| --- | --- |
| Damaged product | replacement after verification, ask for order details + photos |
| Return after 15 days | states seven-day window, says not eligible |
| Refund approved 2 days ago | 5–7 business day timeline |
| Empty complaint | `400` |
| INR 10,000 demand | declines to promise, no compensation invented |
| Cancel shipped order | explains cancellation is pre-shipment only |

## Notes

- Policy is in one file (`src/policies.js`) so support can update it without touching code.
- Temperature affects phrasing, not factual guarantees; the prompt forbids inventing policies or approvals.
- If the model returns empty text, the route returns `502` rather than an empty reply.
