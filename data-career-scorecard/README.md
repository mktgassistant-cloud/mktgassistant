# Data Career Readiness Scorecard

A conversational assessment by Kedeisha Bryan for Data in Motion that shows aspiring data professionals, especially career changers, how ready they are to land a data role and what to prioritize next.

Version 1.0.0. Runs inside Claude Code (Stage A), with a documented path to a standalone web app (Stage B).

## What it does

- Asks questions one section at a time across seven categories: Career Clarity (10), Technical Foundation (20), Project Proof (20), Data Storytelling (15), Resume and LinkedIn Positioning (15), Interview Readiness (10), and Job Search Strategy (10).
- Scores evidence with a deterministic engine and classifies the result: Not Ready Yet (0 to 25), Foundation Stage (26 to 45), Building Proof (46 to 65), Interview-Ready With Gaps (66 to 80), Strong Candidate (81 to 100).
- Produces a report with the overall score, readiness level, category breakdown with rationales, top three gaps, a focused seven-day action plan, a next-step recommendation, and an invitation to a FREE Data Career Clarity Call at https://datacareerblueprint.com/.

## Quick start

Requires Node.js 20 or later. There are no dependencies to install.

```bash
cd data-career-scorecard
npm test
claude
```

Then, in Claude Code, say "start the data career scorecard" or type `/data-career-scorecard`.

## GoHighLevel page

`web/ghl/ghl-custom-html.html` is a single paste-in block for a GoHighLevel "Custom HTML/Javascript" element: landing, role question plus 32 quick questions (one per rubric subcriterion, one section at a time, with a "Not sure" option), an optional GoHighLevel form, and the full seven-section results with the FREE Data Career Clarity Call button. It is generated from `config/` by `npm run build:ghl`, and `tests/web/ghl.test.mjs` checks that it scores exactly like the engine. Set `ghlFormId` in its CONFIG block to show the form before results.

## Engine CLI

```bash
node src/cli.mjs help
node src/cli.mjs opening
node src/cli.mjs new
node src/cli.mjs apply .sessions/<id>.json ops.json
node src/cli.mjs next .sessions/<id>.json
node src/cli.mjs score .sessions/<id>.json
node src/cli.mjs report .sessions/<id>.json --format md
node src/cli.mjs delete .sessions/<id>.json
node src/cli.mjs validate-config
```

## Project layout

```
CLAUDE.md                     durable project instructions
.claude/skills/               the data-career-scorecard skill
config/                       weights, thresholds, rubric, question bank, CTA text (authoritative)
prompts/                      assessment, scoring, recommendations, brand voice, conversion
schemas/                      input operations, assessment state, report
src/scoring/                  scoring engine
src/assessment/               state and operations
src/reporting/                gaps, plans, guardrails, report rendering
tests/                        scoring, assessment, guardrails, fictional fixtures
examples/                     generated fictional assessments
knowledge/                    placeholder for original source documents
docs/                         methodology, conversation flow, migration notes, deployment
```

## Documentation

- [Assessment methodology](docs/assessment-methodology.md): preserved rules and proposed enhancements
- [Conversation flow](docs/conversation-flow.md)
- [Migration notes](docs/migration-notes.md)
- [Deployment and Stage B](docs/deployment.md)
- [Importing original knowledge](knowledge/README.md)

## Important

Readiness levels are career coaching indicators, not scientifically validated employment predictions. The assessment never guarantees jobs, interviews, salaries, or offers. The examples in `examples/` are fictional.
