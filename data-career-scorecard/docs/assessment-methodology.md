# Assessment Methodology

This document separates the **preserved methodology** (from the original Data Career Readiness Scorecard specification) from the **proposed enhancements** added to make scoring consistent and testable.

## Preserved methodology

### Categories and fixed weights

| Category | Maximum | What it evaluates |
|---|---:|---|
| Career Clarity | 10 | Target role, understanding of role differences and responsibilities, target industry or company type, connection between background and role |
| Technical Foundation | 20 | Practical ability in spreadsheets, SQL, BI tools, Python, statistics, data cleaning, adapted to the target role |
| Project Proof | 20 | Completed, independent projects that address business problems with clear visuals, context, and recommendations |
| Data Storytelling | 15 | Communicating insights to nontechnical stakeholders, explaining why findings matter, recommending actions, guiding decisions |
| Resume and LinkedIn Positioning | 15 | Alignment with the target role, problem-solver positioning, transferable experience, evidence, project visibility |
| Interview Readiness | 10 | Behavioral preparation (for example STAR), explaining technical work simply, take-home readiness, portfolio walkthroughs |
| Job Search Strategy | 10 | Targeting, networking, outreach, tracking applications, callbacks, interviews, and conversion; channels beyond job boards |
| **Total** | **100** | |

All category scores stay between zero and their maximum. The total is calculated programmatically and can never exceed 100.

### Readiness levels (inclusive)

| Score | Level |
|---|---|
| 0 to 25 | Not Ready Yet |
| 26 to 45 | Foundation Stage |
| 46 to 65 | Building Proof |
| 66 to 80 | Interview-Ready With Gaps |
| 81 to 100 | Strong Candidate |

These are career coaching indicators, not scientifically validated employment predictions. A score is never presented as the probability of receiving an offer.

### Other preserved rules

- Missing evidence is never presented as a confirmed lack of ability. Where evidence is insufficient, ask a follow-up or mark the assessment provisional.
- A brief rationale is recorded for every category score.
- Role-specific tools are not penalized when irrelevant to the target role; substitutions are recorded and held to equivalent standards.
- The final report contains the seven required sections, the top three gaps are prioritized by relevance, missing evidence, severity, impact, and dependencies, and the lowest score is not automatically the top gap.

## Proposed enhancements

### Granular rubric (config/scoring-rubric.json)

The original methodology defines category weights and qualitative criteria. The rubric splits each category into subcriteria (32 in total) whose points add up exactly to the preserved category maximum. The config validator refuses to load a rubric that drifts from the preserved weights.

### Evidence levels and formula

| Level | Meaning |
|---|---|
| 0 | Confirmed absence of the relevant skill or practice |
| 1 | Awareness or introductory understanding |
| 2 | Basic application, often requiring guidance |
| 3 | Independent practical application |
| 4 | Strong, relevant, repeatable demonstrated application |
| null | Unknown or missing evidence (scored as 0 points, reported as missing, makes the result provisional) |

```
subcriterion points = subcriterion max x level / 4
category score      = round_half_up(sum of subcriterion points), clamped to 0..category max
overall score       = sum of the seven rounded category scores
```

Rounding is half up (2.5 becomes 3, 11.25 becomes 11) with a 1e-9 tolerance for floating point noise. Because every subcriterion maximum is an integer, raw points are always multiples of 0.25, so the rule is applied consistently.

### Role profiles and substitutions

Each role in the rubric lists accepted tools for the "Python or relevant role-specific analytical tools" subcriterion:

| Role | Accepted tools |
|---|---|
| Data Analyst | Python, R |
| Business Analyst | Python, R, advanced Excel modeling |
| BI Analyst | DAX, Power Query, Python |
| Analytics Engineer | dbt, Python |
| Data Scientist | Python, R |
| Not sure yet, other | Python, R |

Roles also carry mild category relevance weights for gap ranking (for example Career Clarity is weighted higher when the candidate is not sure of their role).

### Gap prioritization

```
priority = ((pointsMissing / 20) x roleRelevance x (1 + severity)
            + missingEvidencePoints x 0.03
            + 0.15 x number of dependent categories below 60%)
           x 0.5 if a prerequisite category is critically weak (below 40%)
```

- Severity: below 40% critical (1.0), below 60% significant (0.5), below 80% moderate (0.2), otherwise refinement (0).
- Dependencies: Career Clarity supports Technical Foundation, Resume and LinkedIn, and Job Search; Technical Foundation supports Project Proof; Project Proof supports Resume and LinkedIn, Interview Readiness, and Data Storytelling.
- After ranking, the top three are reordered so that a critically weak prerequisite comes before the gaps it blocks.
- Gap types: skill (Technical Foundation, Project Proof, Data Storytelling), positioning (Career Clarity, Resume and LinkedIn), execution (Interview Readiness, Job Search Strategy).

All values are configurable in `config/scoring-rubric.json` under `prioritization`.

### Next-step status rules

| Condition (checked in order) | Status |
|---|---|
| Total 45 or below | Not ready yet |
| Skill categories at 75% or more, and positioning below 55% or execution below 50% | Already competitive but poorly positioned |
| Total 81 or above | Competitive and ready to pursue opportunities strategically |
| Total 66 or above and every category at 60% or more | Competitive and ready to pursue opportunities strategically |
| Otherwise | Close but missing critical gaps |

### Seven-day plan templates

Each category has six concrete steps (objective, action, deliverable) in `src/reporting/templates.mjs`, filled with role-relevant tools and the target industry. Days 1 to 4 address the top gap, days 5 and 6 the second gap, and day 7 reviews progress. Claude may replace the plan with a candidate-specific one through the narrative file, subject to the same focus and guardrail checks.

### CTA mapping

Not Ready Yet and Foundation Stage use the foundation wording, Building Proof and Interview-Ready With Gaps use the proof wording, and Strong Candidate uses the strong wording. All three variants are the preserved example texts.
