# Deployment

## Stage A: Claude Code assessment (this repository)

Requirements: Node.js 20 or later and an authenticated Claude Code session. No API key, web app, or package install is needed.

```bash
cd data-career-scorecard
npm test
npm run validate-config
claude
```

Inside Claude Code, say "start the data career scorecard" or type `/data-career-scorecard`.

Claude Code discovers project skills from `.claude/skills/` in the directory where it is launched, so launch it from inside `data-career-scorecard/`. If this folder lives inside a larger repository and you launch Claude Code from the repository root, the skill may not be listed; open Claude Code in this folder instead.

To run the engine without Claude (for example to test a state file), use the CLI directly: `node src/cli.mjs help`.

## Stage B: optional standalone web application

Stage B is documented only. Do not build optional integrations until the core assessment tests pass, and do not create external accounts or install paid services automatically.

### Suggested stack

- Next.js (App Router) with TypeScript
- Tailwind CSS
- Anthropic Claude API, called only from server routes
- Zod for validating model output and API input
- Optional PostgreSQL or Supabase for consent-based persistence

### Architecture

```
Browser (Next.js pages)
  landing page ─ assessment chat ─ progress indicator ─ results scorecard
        │
        ▼
Server routes (Next.js route handlers, server-only)
  POST /api/assessment/start      create state (src/assessment/state.mjs)
  POST /api/assessment/message    call Claude with prompts/*.md, receive structured operations,
                                  validate with Zod, apply with applyOperations()
  GET  /api/assessment/report     buildReport() + renderMarkdown() or JSON
        │
        ├── Claude API (key in server environment only)
        └── optional database (only with explicit consent)
```

### Implementation steps

1. Create the Next.js app in a sibling folder (for example `web/`) and import the Stage A modules from `src/` directly. Keep `config/` as the single source of truth.
2. Port `schemas/assessment-operations.schema.json` to Zod schemas. Ask Claude (via tool use or structured output) to return operations, not scores. Validate every operation before applying it.
3. Compute scores, readiness levels, gaps, plans, and CTAs only with the Stage A engine. Never display a number produced by the model.
4. Run `buildReport()` before display or storage so the guardrails and schema checks apply. Reject and retry model narrative that fails them.
5. Keep `ANTHROPIC_API_KEY` server-side (see `.env.example`). Never expose it in client bundles or logs.
6. Build the UI: branded landing page, conversational assessment, progress indicator (from `state.completion`), results scorecard, category breakdown, top three gaps, seven-day plan, and the FREE Data Career Clarity Call link to https://datacareerblueprint.com/.
7. Optional features, each behind a configuration flag and each added only after the core tests pass:
   - Consent-based lead capture (explicit opt-in, store only what is needed).
   - Downloadable report (render the Markdown report to PDF on the server).
   - Reassessment workflow (reload a consented saved state and compare scores).
   - Analytics dashboard (aggregate, de-identified data only).
8. Add end-to-end tests that drive the API with the fictional candidates in `tests/fixtures/` and assert the same scores as Stage A.

### Data handling

- Persistence is off by default. Store state only after the candidate opts in, and provide deletion.
- Do not send candidate data to third-party services (analytics, CRMs, email tools) without appropriate consent.
- Do not collect names or contact details unless the candidate chooses to give them for lead capture.
