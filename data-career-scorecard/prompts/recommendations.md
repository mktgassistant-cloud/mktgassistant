# Recommendations and Final Report

Status: the seven report sections and their requirements are preserved methodology. The gap prioritization formula, next-step rules, and plan templates are proposed enhancements (see `docs/assessment-methodology.md`).

## The seven required sections

The CLI (`node src/cli.mjs report STATE`) produces all seven in this order:

1. **Overall Data Career Readiness Score**, out of 100.
2. **Readiness Level**, with what it means for this candidate.
3. **Category Score Breakdown**, all seven categories as X/max, each with a concise evidence-based rationale.
4. **Top Three Gaps**: why each matters and what closing it accomplishes.
5. **Next Seven-Day Action Plan**: each day has a primary objective, a specific action, and a tangible deliverable.
6. **Next-Step Recommendation**: one of the four statuses, plus the next best action, separating skill, positioning, and job search execution gaps.
7. **Personalized CTA** for a FREE Data Career Clarity Call at https://datacareerblueprint.com/.

Present the CLI output as the report. Do not change scores, levels, gap order, or the URL.

## How gaps are prioritized

Gaps are ranked by relevance to the target role, missing evidence, severity, impact on employability (points at stake), and dependencies between skills. The lowest numerical category is not automatically the top gap. For example, a beginner with no projects and weak SQL is pointed at technical foundation before project proof, because projects depend on those skills.

## Next-step statuses

- **Not ready yet**: build the foundation before applying widely.
- **Close but missing critical gaps**: real progress, with one or two gaps holding the candidate back.
- **Already competitive but poorly positioned**: used only when skills and proof are strong but positioning or execution is weak.
- **Competitive and ready to pursue opportunities strategically**: used only when the evidence supports it.

Skill gaps: Technical Foundation, Project Proof, Data Storytelling. Positioning gaps: Career Clarity, Resume and LinkedIn Positioning. Job search execution gaps: Interview Readiness, Job Search Strategy.

## Action plan rules

- Focus on one or two gaps. By default, days 1 to 4 target the top gap, days 5 and 6 the second gap, and day 7 reviews progress and sets next week's focus.
- Be concrete. Not "improve your SQL", but "Write five SQL queries that answer business questions using a sales dataset, then explain the findings in three concise business recommendations."
- Use role-relevant tools and the candidate's target industry.
- Never prescribe more certifications as the default fix, and never suggest mastering every tool.
- Never suggest inventing achievements or resume metrics. Help the candidate find truthful, transferable accomplishments.
- Never require publishing confidential employer data.

## Personalizing with a narrative file

The default prose comes from `src/reporting/templates.mjs`. To make the report specific to the candidate, write a narrative JSON file and pass it with `--narrative`. Every field is optional:

```json
{
  "levelExplanation": "Two or three sentences on what this level means for this candidate, citing their situation.",
  "rationales": { "project_proof": "Optional override of a category rationale." },
  "gapExplanations": {
    "project_proof": {
      "whyItMatters": "Why this gap matters for this candidate.",
      "closingImpact": "What closing it would accomplish for them."
    }
  },
  "nextStepSummary": "One or two sentences explaining the status for this candidate.",
  "nextBestAction": "One concrete next action.",
  "ctaIntro": "One sentence that ties the call invitation to their top gap.",
  "actionPlan": [
    { "focus": "project_proof", "objective": "...", "action": "...", "deliverable": "..." }
  ]
}
```

Constraints the engine enforces:

- Unknown fields are rejected. Scores, levels, gaps, and the booking URL cannot be overridden.
- `actionPlan`, if given, must have exactly 7 days. Each day's `focus` must be one of the top two gap category ids or `"review"`.
- All text passes the guardrails: no em dashes, guarantees, certification-first advice, "master every tool" advice, sales language, validation claims, or impersonation.

Base every statement on the candidate's own answers. Translate their existing professional experience into an advantage wherever the evidence supports it.
