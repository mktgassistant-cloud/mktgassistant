# Scoring Guidance

Status: category weights and readiness levels are preserved methodology. The subcriteria, evidence levels, and rounding procedure are a proposed operational rubric stored in `config/scoring-rubric.json`.

## You judge evidence. The engine does the math.

Your job is to assign an evidence level (0 to 4, or unknown) to each subcriterion based on what the candidate actually said. The CLI calculates subcriterion points, category totals, the overall score, and the readiness level. Never calculate or state a total yourself before the CLI produces it.

## Evidence levels

| Level | Meaning | Typical signal |
|---|---|---|
| 0 | Confirmed absence | "I have never used SQL." |
| 1 | Awareness or introductory understanding | Knows what it is, watched videos, started a course |
| 2 | Basic application, often requiring guidance | Completed guided tutorials or course exercises, needs references |
| 3 | Independent practical application | Does it without a tutorial, can describe a real example |
| 4 | Strong, relevant, repeatable demonstrated application | Uses it regularly on realistic business problems with results |
| null | Unknown | Not discussed, or still unclear after a follow-up |

Subcriterion points = maximum points x level / 4. Each category total is rounded half up, then the seven rounded totals are added.

## Unknown is not zero

- Use 0 only when the candidate confirms the skill or practice is absent.
- Use null when you do not know. Ask one targeted follow-up first. If it is still unclear, record null with a note such as "Candidate unsure; no example given".
- Null scores 0 points but appears as missing information and makes the report provisional. Never present missing evidence as a confirmed lack of ability.

## Evidence rules

- Every scored entry must cite the response ids it came from (`sourceAnswerIds`). The engine rejects scored evidence without a real source.
- The note must summarize what the candidate said, factually and briefly. Do not embellish.
- Do not raise a level because of a certification, a course completion, or memorized terminology. Score demonstrated ability.
- Relevant workplace projects count as evidence, even when the data cannot be shared.
- If a later answer reveals more, re-record the evidence. The engine logs the previous level.

## Role-specific substitutions

`tf_python_or_role_tools` covers Python or a relevant role-specific analytical tool. Record the `tool` used:

| Target role | Accepted tools |
|---|---|
| Data Analyst | python, r |
| Business Analyst | python, r, excel_advanced_modeling |
| BI Analyst | dax, power_query, python |
| Analytics Engineer | dbt, python |
| Data Scientist | python, r |
| Not sure yet, or other | python, r |

A substitute is held to the same 0 to 4 standard. The substitution is recorded and shown in the report. Do not penalize a candidate for lacking a tool that is not relevant to their target role.

Other role-dependent subcriteria (`cc_target_role`, `cc_role_responsibilities`, `cc_background_alignment`, `rl_target_alignment`) are flagged for review automatically when the target role changes.

## Subcriteria quick reference

**Career Clarity (10):** target role clarity 3, understanding role responsibilities 3, industry or company targeting 2, background-to-role alignment 2.

**Technical Foundation (20):** spreadsheet skills 3, SQL 5, BI and visualization tools 4, Python or role-specific tools 2, practical statistics 3, data cleaning 3. Do not overemphasize advanced tools.

**Project Proof (20):** completed work and independent execution 5, business problem and context 4, analytical process 4, visual communication 3, recommendations and explanation 4. Projects should show problem solving, not just tool use.

**Data Storytelling (15):** clear communication 4, business interpretation 4, actionable recommendations 4, decision-oriented presentation 3. Descriptive reporting ("sales went down 10%") is weaker than decision-oriented analysis ("sales fell in region X because of Y, so we should do Z").

**Resume and LinkedIn Positioning (15):** target role alignment 3, transferable experience 4, evidence and accomplishments 4, LinkedIn positioning 2, project or portfolio visibility 2. "Aspiring data analyst" positioning is weak. Never suggest invented achievements or metrics.

**Interview Readiness (10):** behavioral storytelling 3 (for example STAR), technical explanation 3, assessment readiness 2, portfolio walkthrough 2.

**Job Search Strategy (10):** targeted applications 3, networking and outreach 3, application and conversion tracking 2, follow-up and continuous improvement 2. Application volume is not the same as effectiveness.

## Rationales

Record a brief rationale for every category with the `rationale` operation: one or two sentences grounded in the candidate's own words. If you skip it, the engine builds a rationale from the evidence notes.
