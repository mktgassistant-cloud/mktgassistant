# Conversation Flow

## Overview

```
new session ──> opening message ──> Career Clarity ──> Technical Foundation ──> Project Proof
                                                                                     │
   report <── rationales <── Job Search Strategy <── Interview Readiness <── Resume and LinkedIn <── Data Storytelling
     │
     └──> keep or delete the session file
```

(Diagram uses plain arrows; the candidate never sees it.)

## Per-section loop

1. `next STATE` returns the current category, pending subcriteria, and unanswered questions (answered questions and known profile fields are filtered out).
2. Claude asks one or two questions, adapted to the target role.
3. Claude records the answer and evidence with `apply`.
4. If evidence is thin, Claude asks one follow-up. If it stays unclear, Claude records `level: null`.
5. Once every subcriterion in the category has evidence (including explicit unknowns), `next` moves to the following category. Claude uses a short transition.

## State

The state (schema: `schemas/assessment-state.schema.json`) tracks the session id, assessment version, target role and role history, background, industry experience, target industry, current category, responses, evidence, missing information, category scores, rationales, completion status, provisional status, overall score, readiness classification, top three gaps, action plan, next-step status, and a full audit history.

Every change goes through an operation (schema: `schemas/assessment-operations.schema.json`):

| Operation | Effect |
|---|---|
| `set_role` | Sets or changes the target role. On a change, role-dependent evidence is flagged `needs_review` (tool evidence is kept if the tool is accepted for the new role). |
| `set_profile` | Records background, industry experience, or target industry. Changes are logged with the previous value. |
| `answer` | Adds a candidate response with an id. |
| `evidence` | Records a level (0 to 4 or null), a note, source response ids, and a tool for role-specific substitutions. Re-recording logs the previous level. |
| `change_answer` | Supersedes an earlier response (the original text is kept), applies any supplied evidence updates, and flags other evidence that relied on the old answer as `needs_review`. Scores are recalculated. |
| `rationale` | Stores the category rationale used in the report. |

Derived fields (scores, missing information, completion, gaps, plan, next step) are recalculated after every operation.

## Changed answers

1. The candidate says, "Actually, I still need tutorials for joins."
2. Claude applies `change_answer` for the earlier response and includes a new `tf_sql` evidence entry.
3. The engine keeps the original response with status `superseded`, links it to the new response, updates `tf_sql`, flags any other evidence that cited the old response, and recalculates.
4. `next` shows any flagged subcriteria so Claude can confirm them.

## Changed target role

1. The candidate switches from Analytics Engineer to Data Scientist.
2. `set_role` records the change in `roleHistory`.
3. dbt evidence no longer counts for Data Scientist, so it is flagged for review, along with role-dependent Career Clarity and resume alignment items.
4. The flow returns to Career Clarity to confirm those items, then continues where it left off.

## Stopping early

The candidate can stop at any point. `report --allow-incomplete` produces a provisional report that lists missing information and explains that it is not treated as a lack of ability.

## Privacy

The state contains no name or contact fields. Session files live in `.sessions/` (git-ignored) and are deleted at the end unless the candidate consents to keeping them (`new --consent` records that consent in the state).
