# Changelog

All notable changes to the Data Career Readiness Scorecard are documented here.

## [1.0.0] - 2026-12-09

### Added

- GoHighLevel paste-in page (`web/ghl/`) generated from config, with a self-serve quiz version of the assessment and tests that it matches the engine.

- Stage A Claude Code implementation of the Data Career Readiness Scorecard.
- Preserved methodology: seven categories with fixed maximums (10, 20, 20, 15, 15, 10, 10), five readiness levels with inclusive ranges, opening message, question bank, report sections, CTA wording, and guardrails.
- Proposed operational rubric (`config/scoring-rubric.json`) with 32 subcriteria, 0 to 4 evidence levels, role-specific tool substitutions, and gap prioritization settings.
- Deterministic scoring engine with half-up rounding per category and programmatic totals and classifications.
- Assessment state management with audit history, answer changes, role changes, and explicit handling of unknown evidence.
- Report builder with top-three gap ranking, focused seven-day action plans, next-step recommendations, and stage-specific CTAs.
- Guardrail checks for em dashes, guarantees, certification-first advice, "master every tool" advice, sales language, validation claims, impersonation, and fabricated evidence.
- JSON Schemas for input operations, assessment state, and the final report.
- CLI used by the Claude Code skill, `data-career-scorecard`.
- Test suites covering scoring, classification boundaries, assessment flow, guardrails, and seven fictional candidates.
- Generated fictional examples and migration, methodology, conversation-flow, and deployment documentation.
