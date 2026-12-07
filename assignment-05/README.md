# Assignment 05 — AI Smart Expense Assistant

Express + LangChain agent over a fixed monthly expense list. All arithmetic
happens in JavaScript; the model only chooses tools and writes prose.

## Setup

```bash
npm install
cp .env.example .env   # set GEMINI_API_KEY
npm start              # http://localhost:3005
npm test
```

| Variable | Default |
| --- | --- |
| `GEMINI_API_KEY` | required |
| `GEMINI_MODEL` | `gemini-2.5-flash` |
| `PORT` | `3005` |
| `TEMPERATURE` | `0` |

## API

`POST /expenses/chat`

```json
{ "prompt": "Where am I spending the most money and how much budget is left?" }
```

Optional bonus flag, only for write requests:

```json
{ "prompt": "Add an expense of 500 for food.", "authorizeExpenseChanges": true }
```

`200` returns `{ "response": "..." }`. `400` on blank prompt, non-boolean
authorization or malformed JSON; `502` on model failure.

## Tools

| Tool | Schema | Result |
| --- | --- | --- |
| `get_total_expenses` | `{}` | total |
| `get_category_expenses` | `{ category }` | category total or not-found + known categories |
| `get_expense_breakdown` | `{}` | all categories, sorted, with total |
| `get_budget_status` | `{ proposedExpense? }` | budget, spent, remaining; fit/shortfall when proposed |
| `add_expense` (bonus) | `{ category, amount > 0 }` | writes, then returns new totals |

`get_budget_status` takes an optional `proposedExpense` so "can I spend 8,000?"
is answered by JavaScript (`shortfall: 1500`), not by the model doing arithmetic.

Pure calculations live in `src/expenses.js` (`sumExpenses`, `categoryTotal`,
`groupByCategory`, `budgetStatus`) and are tested directly against the reference
table, including empty data and an exceeded budget.

## Authorization

`add_expense` checks `configurable.authorizeExpenseChanges`, which the route sets
only from a boolean `authorizeExpenseChanges` in the request body. The model
cannot grant itself permission: without the flag the tool refuses and nothing is
written. The array is in memory, so writes reset on restart, and the reply says
so.

## Acceptance results (live)

| Prompt | Response |
| --- | --- |
| How much have I spent? | INR 13,500 |
| How much did I spend on food? | INR 2,200 across 3 expenses |
| Which category is highest? | Shopping, INR 5,500 |
| How much budget remains? | INR 6,500 |
| Can I spend another INR 8,000? | Exceeds by INR 1,500 |
| How can I reduce expenses? | Suggests cutting shopping, grounded in breakdown |
| How much did I spend on rent? | No recorded expenses; lists known categories |
| Add 500 food, no flag | Not authorized, not recorded |
| Add 500 food, authorized | Recorded; total 14,000, remaining 6,000 |

Tool log confirms one call per topic, separate calls for combined questions, and
refusal before the authorized write. One live call hit the free-tier 15 RPM
limit and returned the generic 502; the retry after the cooldown succeeded.

`npm test`: 16/16 — reference totals, grouping, overspend, empty data, tool
registration, Zod rejection of zero/negative/Infinity, authorization refusal,
route validation and final-message extraction.
