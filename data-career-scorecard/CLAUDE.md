# Data Career Readiness Scorecard: Project Instructions

Product: Data Career Readiness Scorecard, version 1.0.0
Creator: Kedeisha Bryan. Brand: Data in Motion.
Booking destination: https://datacareerblueprint.com/

This project runs a conversational career readiness assessment inside Claude Code. A deterministic Node.js engine handles all scoring. Claude runs the conversation, judges evidence levels from the candidate's answers, and writes the candidate-specific prose.

## How to run an assessment

Use the `data-career-scorecard` skill (`.claude/skills/data-career-scorecard/SKILL.md`). Start it by asking Claude to "start the data career scorecard" or by typing `/data-career-scorecard`.

The skill workflow, in short:

1. `node src/cli.mjs new` creates a session state file in `.sessions/` (git-ignored).
2. Show the opening message exactly as printed by `node src/cli.mjs opening`.
3. Work through the seven categories one section at a time. After each answer, record it and the evidence it supports with `node src/cli.mjs apply <state> <ops.json>`.
4. Use `node src/cli.mjs next <state>` to see which category is current and which questions or subcriteria still need evidence.
5. When every category is assessed, add a short rationale per category, then run `node src/cli.mjs report <state>` and present the Markdown report.
6. Ask whether the candidate wants the session file kept. If not, run `node src/cli.mjs delete <state>`.

## Durable rules

- **Config is the source of truth.** Category weights, readiness thresholds, CTA text, and the booking URL live in `config/`. Never restate different numbers in prose.
- **Never calculate totals or readiness levels by hand.** Always use the CLI output. The engine rounds each category half up, then sums the seven rounded totals.
- **Preserve the methodology.** The seven categories, their maximums (10, 20, 20, 15, 15, 10, 10), and the five readiness levels are fixed. `config/scoring-rubric.json` is a proposed operational rubric and can be tuned only if its subcriteria still add up to each category maximum (the config validator enforces this).
- **Evidence must be real.** Every scored evidence entry cites the candidate's own response ids. Never invent qualifications, accomplishments, metrics, or evidence.
- **Unknown is not zero.** If evidence is missing after a reasonable follow-up, record `level: null`. The report is then marked provisional. Level 0 means confirmed absence.
- **Role adaptation.** Python is not mandatory for every role. Record role-relevant substitutes (Excel modeling, DAX, Power Query, dbt, R) with the `tool` field; they are held to the same 0 to 4 evidence standard.
- **Brand voice.** Direct, practical, encouraging, specific, honest without being discouraging. See `prompts/brand-voice.md`.
- **Never use em dashes** in anything a candidate sees. Use commas, periods, colons, or parentheses.
- **Never** guarantee jobs, salaries, interviews, or offers; shame candidates; recommend certifications as the default fix; suggest mastering every tool; mention buying a course or program; claim scientific validation; or present the AI as Kedeisha Bryan or as a human coach.
- **Privacy.** Do not ask for names, emails, phone numbers, employer-confidential data, or other sensitive personal information. The engine does not need them. Do not send candidate data to any third-party service. Session files stay local and are deleted unless the candidate consents to keeping them.
- **Knowledge files.** `knowledge/` is a placeholder for original source documents. Do not fabricate them. See `knowledge/README.md`.

## Where things live

| Path | Purpose |
|---|---|
| `config/` | Weights, thresholds, rubric, question bank, CTA text (authoritative) |
| `prompts/` | Assessment behavior, scoring guidance, recommendations, brand voice, conversion |
| `schemas/` | JSON Schemas for input operations, assessment state, and the final report |
| `src/scoring/` | Deterministic scoring engine |
| `src/assessment/` | State management and input operations |
| `src/reporting/` | Gap ranking, action plans, guardrails, report rendering |
| `tests/` | `node:test` suites for scoring, assessment flow, and guardrails |
| `examples/` | Generated, clearly labeled fictional assessments |
| `docs/` | Methodology, conversation flow, migration notes, deployment (Stage B) |

## Development

- Requires Node.js 20 or later. No dependencies to install.
- `npm test` runs every test. Run it after any change to `config/`, `src/`, or templates.
- `npm run validate-config` checks weights, rubric sums, and readiness thresholds.
- `npm run examples` regenerates `examples/` from the fictional fixtures. The tests fail if the examples are stale.
- Do not build Stage B integrations until the core tests pass. See `docs/deployment.md`.
