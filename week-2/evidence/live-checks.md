# Week 2 live checks

Date: 2026-12-22 UTC  
Model: `gemini-3.5-flash-lite`  
Data: synthetic only

Credentials and connection strings are intentionally omitted.

## Assignment 01 — Study plan

- Seeded the synthetic React goal with Hooks, Routing and Redux, Beginner proficiency, and 1.5 hours per day.
- Live preview returned HTTP 200, 5 inclusive days, and a 7.5-hour budget.
- StudyPlan count did not change during preview.
- Confirm returned HTTP 201 with `source: "ai"`; one StudyPlan was present after confirmation.
- The saved plan text is an editable draft. This smoke check exercised confirmation; it does not claim an instructor or student independently verified every time allocation.

## Assignment 02 — Interview practice

- Created a synthetic Intermediate Frontend Developer profile (HTTP 201).
- Generated and saved five role and topic-related questions (HTTP 201).
- Evaluated a synthetic closure answer and saved feedback (HTTP 201).
- Read the saved review back from history; one review was returned.

## Assignment 03 — Project review

- Created a synthetic React rubric and submission (HTTP 201 for each).
- Generated a rubric-grounded draft from the supplied summary and code excerpt (HTTP 201).
- Read the saved draft back; one review was returned with `status: "draft"`. No approval was issued during the smoke check.

## Automated checks

- `npm test` passed in all three server folders. Tests stub model and persistence calls for deterministic coverage.
- `npm run build` passed in all three client folders.
- Node syntax checks passed for server JavaScript files.
