# Migration Notes

This repository migrates the Data Career Readiness Scorecard (version 1.0.0, by Kedeisha Bryan for Data in Motion) from its original conversational specification into a portable Claude Code project with a deterministic scoring engine.

## Source

The migration is based on the "Data Career Readiness Scorecard: Complete Claude Code Migration Specification". No original knowledge documents (for example the original GPT instructions or uploaded files) were available. See `knowledge/README.md` to import them.

## Preserved methodology

These elements are carried over as specified and should only change if the original owner changes the methodology:

| Element | Where it lives |
|---|---|
| Product identity and booking URL | `config/scorecard.json` |
| Seven categories and fixed maximums (10, 20, 20, 15, 15, 10, 10) | `config/scorecard.json` |
| Five readiness levels and inclusive ranges | `config/readiness-levels.json` |
| Exact opening message | `config/scorecard.json`, `prompts/assessment.md` |
| One-section-at-a-time flow, answer reuse, follow-ups, role adaptation | `prompts/assessment.md`, `src/assessment/state.mjs` |
| Question bank (as conversational guidance) | `config/question-bank.json` |
| Category evaluation criteria | `prompts/scoring.md`, `docs/assessment-methodology.md` |
| Seven report sections | `src/reporting/report.mjs`, `prompts/recommendations.md` |
| Four next-step statuses | `src/reporting/analysis.mjs` |
| CTA example wording for foundation, proof, and strong candidates | `config/scorecard.json`, `prompts/conversion.md` |
| Brand voice | `prompts/brand-voice.md` |
| Guardrails | `prompts/brand-voice.md`, `src/reporting/guardrails.mjs` |

## Proposed enhancements

These operationalize the methodology. They are configurable and clearly marked `proposed` in config:

| Enhancement | Where it lives | Why |
|---|---|---|
| 32-subcriterion rubric with points summing to each category maximum | `config/scoring-rubric.json` | Consistent, explainable scoring |
| 0 to 4 evidence levels plus null for unknown | `config/scoring-rubric.json` | Separates unknown from confirmed absence |
| Half-up rounding per category, then summing | `src/scoring/score.mjs` | Deterministic totals |
| Role profiles with accepted substitute tools | `config/scoring-rubric.json` | Python is not mandatory for every role |
| Gap prioritization formula with dependencies | `config/scoring-rubric.json`, `src/reporting/analysis.mjs` | Lowest score is not automatically the top gap |
| Next-step status thresholds | `src/reporting/analysis.mjs` | Repeatable status decisions |
| Seven-day plan templates (six steps per category) | `src/reporting/templates.mjs` | Concrete defaults Claude can personalize |
| Readiness level "meaning" copy and CTA variant mapping | `config/readiness-levels.json` | The spec gives labels and three CTA examples, not per-level copy |
| Narrative override file with validation | `src/reporting/report.mjs` | Claude writes candidate-specific prose without touching numbers |
| Automated guardrail checks | `src/reporting/guardrails.mjs` | Enforces voice and safety rules in code |
| Input operations, state, and report JSON Schemas | `schemas/` | Structured inputs, state, and outputs |
| Audit history, superseded responses, `needs_review` evidence | `src/assessment/state.mjs` | Never silently change earlier responses |
| Local, git-ignored session files with consent flag | `src/cli.mjs`, `.gitignore` | Optional persistence without storing data by default |

## Decisions and assumptions

- **Runtime.** Stage A uses plain Node.js (20 or later) with no dependencies, tested with the built-in `node:test` runner. The modules are ES modules that can be imported unchanged into a Next.js app in Stage B.
- **Claude judges, code calculates.** Claude assigns evidence levels from the conversation. The engine does all arithmetic and classification.
- **Rounding.** "Nearest whole number using a consistent method" is implemented as round half up at the category level.
- **CTA mapping.** Not Ready Yet uses the foundation-stage example; Interview-Ready With Gaps uses the building-proof example. Both are judgment calls because the spec provides three examples for five levels.
- **Role-dependent subcriteria.** Target role clarity, role responsibilities, background-to-role alignment, resume target alignment, and the role-specific tool subcriterion are treated as role-dependent and are flagged for review when the role changes.
- **Top three gaps always shown.** Even strong candidates get three gaps, labeled by severity (a "refinement" gap is not a weakness).
- **CTA intro.** The report adds one personalized sentence before the preserved CTA wording.
- **Opening message.** Stored with typographic apostrophes and line breaks exactly as written in the specification.

## Known limitations

- Evidence levels depend on Claude's judgment of the candidate's self-report. The rubric and prompts make that judgment consistent, but it is not independently verified.
- The guardrail checks are pattern-based. They catch common violations (em dashes, guarantees, certification-first advice, sales language) but cannot catch every possible phrasing, so the prompts still matter.
- The question bank maps questions to subcriteria as guidance; one answer often informs several subcriteria and Claude decides which.
- The gap prioritization weights are reasonable defaults, not calibrated against outcome data.
