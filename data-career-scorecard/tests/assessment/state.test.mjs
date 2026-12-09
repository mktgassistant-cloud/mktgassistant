import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, recordAnswer, recordEvidence, changeAnswer, setTargetRole, setProfile, nextQuestions, normalizeRole,
} from '../../src/assessment/state.mjs';
import { loadSchema, validate } from '../../src/schema/validate.mjs';
import { buildCandidate, CANDIDATES, FIXED_NOW } from '../fixtures/candidates.mjs';

const opts = { now: FIXED_NOW };
const stateSchema = loadSchema('assessment-state.schema.json');
const fresh = () => createState({ sessionId: 'test', now: FIXED_NOW });

test('new state tracks every required field and validates against the schema', () => {
  const s = fresh();
  for (const k of ['sessionId', 'version', 'targetRole', 'background', 'industryExperience', 'targetIndustry', 'currentCategory',
    'responses', 'evidence', 'missingInformation', 'categoryScores', 'rationales', 'completion', 'provisional',
    'overallScore', 'classification', 'topGaps', 'actionPlan', 'nextStep']) {
    assert.ok(k in s, k);
  }
  assert.equal(s.version, '1.0.0');
  assert.equal(s.currentCategory, 'career_clarity');
  assert.equal(s.consent.storeState, false);
  assert.deepEqual(validate(s, stateSchema), []);
});

test('every fictional candidate state validates against the schema', () => {
  for (const def of Object.values(CANDIDATES)) {
    assert.deepEqual(validate(buildCandidate(def), stateSchema), [], def.id);
  }
});

test('missing evidence is kept separate from Level 0 and marks results provisional', () => {
  let s = recordAnswer(fresh(), { categoryId: 'technical_foundation', text: 'Not sure how to describe my SQL.' }, opts);
  s = recordEvidence(s, { subcriterionId: 'tf_sql', level: null, note: 'Candidate unsure; needs a follow-up example' }, opts);
  assert.equal(s.evidence.tf_sql.status, 'unknown');
  assert.ok(s.missingInformation.some((m) => m.subcriterionId === 'tf_sql' && m.reason === 'unknown'));
  assert.equal(s.provisional, true);

  let z = recordAnswer(fresh(), { categoryId: 'technical_foundation', text: 'I have never written SQL.' }, opts);
  z = recordEvidence(z, { subcriterionId: 'tf_sql', level: 0, note: 'Confirmed no SQL experience', sourceAnswerIds: ['r1'] }, opts);
  assert.equal(z.evidence.tf_sql.status, 'assessed');
  assert.ok(!z.missingInformation.some((m) => m.subcriterionId === 'tf_sql'));
});

test('unknown evidence and Level 0 score the same points but only unknown is provisional', () => {
  const unknown = buildCandidate({ id: 'u', role: 'Data Analyst', levels: Object.fromEntries(
    ['career_clarity', 'technical_foundation', 'project_proof', 'data_storytelling', 'resume_linkedin', 'interview_readiness', 'job_search_strategy']
      .map((c) => [c, c === 'career_clarity' ? 2 : null]),
  ) });
  const zero = buildCandidate({ id: 'z', role: 'Data Analyst', levels: Object.fromEntries(
    ['career_clarity', 'technical_foundation', 'project_proof', 'data_storytelling', 'resume_linkedin', 'interview_readiness', 'job_search_strategy']
      .map((c) => [c, c === 'career_clarity' ? 2 : 0]),
  ) });
  assert.equal(unknown.overallScore, zero.overallScore);
  assert.equal(unknown.provisional, true);
  assert.equal(zero.provisional, false);
  assert.equal(unknown.missingInformation.length, 28); // 32 subcriteria minus 4 in Career Clarity
  assert.equal(zero.missingInformation.length, 0);
});

test('scored evidence must cite a real candidate response (no fabricated evidence)', () => {
  const s = fresh();
  assert.throws(() => recordEvidence(s, { subcriterionId: 'tf_sql', level: 3, note: 'Writes joins' }), /must cite at least one candidate response/);
  assert.throws(() => recordEvidence(s, { subcriterionId: 'tf_sql', level: 3, note: 'Writes joins', sourceAnswerIds: ['r99'] }), /unknown response r99/);
  const a = recordAnswer(s, { categoryId: 'technical_foundation', text: 'I write joins daily.' }, opts);
  assert.throws(() => recordEvidence(a, { subcriterionId: 'tf_sql', level: 3, note: '', sourceAnswerIds: ['r1'] }), /needs a short note/);
});

test('invalid inputs are rejected', () => {
  const s = recordAnswer(fresh(), { categoryId: 'technical_foundation', text: 'Some SQL.' }, opts);
  for (const level of [5, -1, 1.5, '2']) {
    assert.throws(() => recordEvidence(s, { subcriterionId: 'tf_sql', level, note: 'x', sourceAnswerIds: ['r1'] }), /integer from 0 to 4/);
  }
  assert.throws(() => recordEvidence(s, { subcriterionId: 'tf_sql', note: 'x', sourceAnswerIds: ['r1'] }), /level is required/);
  assert.throws(() => recordEvidence(s, { subcriterionId: 'tf_magic', level: 2, note: 'x', sourceAnswerIds: ['r1'] }), /Unknown subcriterion/);
  assert.throws(() => recordAnswer(s, { categoryId: 'nope', text: 'x' }), /Unknown category/);
  assert.throws(() => recordAnswer(s, { categoryId: 'career_clarity', text: '   ' }), /non-empty/);
  assert.throws(() => recordAnswer(s, { categoryId: 'career_clarity', questionId: 'zz_9', text: 'x' }), /Unknown question/);
  assert.throws(() => setProfile(s, { email: 'someone@example.com' }), /Unknown profile field/);
  assert.throws(() => setTargetRole(s, ''), /non-empty/);
});

test('role-specific tool substitution is recorded and scored on the same levels', () => {
  let s = setTargetRole(fresh(), 'BI Analyst', opts);
  s = recordAnswer(s, { categoryId: 'technical_foundation', text: 'I write DAX measures and Power Query transforms on my own.' }, opts);
  s = recordEvidence(s, { subcriterionId: 'tf_python_or_role_tools', level: 3, note: 'Independent DAX measures', sourceAnswerIds: ['r1'], tool: 'dax' }, opts);
  const e = s.evidence.tf_python_or_role_tools;
  assert.equal(e.tool, 'dax');
  assert.deepEqual({ standard: e.substitution.standard, substitute: e.substitution.substitute }, { standard: 'python', substitute: 'dax' });
  assert.match(e.substitution.reason, /BI Analyst/);

  let p = setTargetRole(fresh(), 'BI Analyst', opts);
  p = recordAnswer(p, { categoryId: 'technical_foundation', text: 'I use Python on my own.' }, opts);
  p = recordEvidence(p, { subcriterionId: 'tf_python_or_role_tools', level: 3, note: 'Independent Python', sourceAnswerIds: ['r1'], tool: 'python' }, opts);
  assert.equal(s.categoryScores.technical_foundation, p.categoryScores.technical_foundation, 'equivalent evidence standard');
  assert.equal(p.evidence.tf_python_or_role_tools.substitution, undefined);
});

test('Python is not mandatory for a Business Analyst: advanced Excel modeling counts', () => {
  let s = setTargetRole(fresh(), 'Business Analyst', opts);
  s = recordAnswer(s, { categoryId: 'technical_foundation', text: 'I build scenario models in Excel.' }, opts);
  s = recordEvidence(s, { subcriterionId: 'tf_python_or_role_tools', level: 4, note: 'Builds scenario models', sourceAnswerIds: ['r1'], tool: 'excel_advanced_modeling' }, opts);
  assert.equal(s.evidence.tf_python_or_role_tools.level, 4);
});

test('a tool that is not relevant to the role cannot be substituted', () => {
  let s = setTargetRole(fresh(), 'Data Scientist', opts);
  s = recordAnswer(s, { categoryId: 'technical_foundation', text: 'I know DAX.' }, opts);
  assert.throws(() => recordEvidence(s, { subcriterionId: 'tf_python_or_role_tools', level: 3, note: 'DAX', sourceAnswerIds: ['r1'], tool: 'dax' }), /not an accepted substitute/);
  assert.throws(() => recordEvidence(s, { subcriterionId: 'tf_python_or_role_tools', level: 3, note: 'Something', sourceAnswerIds: ['r1'] }), /must name the tool/);
});

test('changing an answer keeps the original, flags dependent evidence, and recalculates', () => {
  let s = setTargetRole(fresh(), 'Data Analyst', opts);
  s = recordAnswer(s, { categoryId: 'technical_foundation', questionId: 'tf_3', text: 'I write SQL with joins and CTEs on my own.' }, opts);
  s = recordEvidence(s, { subcriterionId: 'tf_sql', level: 4, note: 'Independent joins and CTEs', sourceAnswerIds: ['r1'] }, opts);
  s = recordEvidence(s, { subcriterionId: 'tf_data_cleaning', level: 3, note: 'Cleans data in SQL', sourceAnswerIds: ['r1'] }, opts);
  const before = s.categoryScores.technical_foundation;

  // Change with an explicit re-assessment of SQL only.
  const c = changeAnswer(s, 'r1', 'Actually I still follow tutorials for anything beyond SELECT.', {
    evidenceUpdates: [{ subcriterionId: 'tf_sql', level: 2, note: 'Guided SQL beyond basic SELECT' }],
  }, opts);
  const old = c.responses.find((r) => r.id === 'r1');
  const neu = c.responses.find((r) => r.id === 'r2');
  assert.equal(old.status, 'superseded');
  assert.equal(old.text, 'I write SQL with joins and CTEs on my own.', 'original response is never silently changed');
  assert.equal(old.supersededBy, 'r2');
  assert.equal(neu.supersedes, 'r1');
  assert.equal(c.evidence.tf_sql.level, 2);
  assert.deepEqual(c.evidence.tf_sql.sourceAnswerIds, ['r2']);
  assert.equal(c.evidence.tf_data_cleaning.status, 'needs_review');
  assert.equal(c.evidence.tf_data_cleaning.previousLevel, 3);
  assert.ok(c.categoryScores.technical_foundation < before, 'score recalculated');
  assert.equal(c.provisional, true);
  assert.ok(c.history.some((h) => h.type === 'answer_changed'));
  assert.ok(c.history.some((h) => h.type === 'evidence_flagged_for_review' && h.detail.subcriterionId === 'tf_data_cleaning'));
  assert.throws(() => changeAnswer(c, 'r1', 'again'), /already superseded/);
});

test('re-recording evidence is logged with the previous level, never silent', () => {
  let s = recordAnswer(fresh(), { categoryId: 'technical_foundation', text: 'SQL answer' }, opts);
  s = recordEvidence(s, { subcriterionId: 'tf_sql', level: 2, note: 'Guided', sourceAnswerIds: ['r1'] }, opts);
  s = recordEvidence(s, { subcriterionId: 'tf_sql', level: 3, note: 'Follow-up showed independent work', sourceAnswerIds: ['r1'] }, opts);
  const h = s.history.filter((x) => x.type === 'evidence_updated');
  assert.equal(h.length, 1);
  assert.equal(h[0].detail.previousLevel, 2);
  assert.equal(h[0].detail.level, 3);
});

test('changing target role re-evaluates role-dependent criteria', () => {
  let s = buildCandidate({ ...CANDIDATES.strongSkillsWeakPositioning });
  assert.equal(s.targetRole.id, 'analytics_engineer');
  assert.equal(s.evidence.tf_python_or_role_tools.tool, 'dbt');
  const before = s.overallScore;

  s = setTargetRole(s, 'Data Scientist', opts);
  assert.equal(s.roleHistory.length, 1);
  assert.equal(s.roleHistory[0].from.id, 'analytics_engineer');
  // dbt is not an accepted tool for Data Scientist, so it needs review.
  assert.equal(s.evidence.tf_python_or_role_tools.status, 'needs_review');
  // Role-dependent career clarity and resume alignment also need review.
  for (const id of ['cc_target_role', 'cc_role_responsibilities', 'cc_background_alignment', 'rl_target_alignment']) {
    assert.equal(s.evidence[id].status, 'needs_review', id);
  }
  // Role-independent evidence is untouched.
  assert.equal(s.evidence.tf_sql.status, 'assessed');
  assert.ok(s.overallScore < before);
  assert.equal(s.provisional, true);
  assert.equal(s.currentCategory, 'career_clarity');
  const next = nextQuestions(s);
  assert.ok(next.pendingSubcriteria.every((p) => p.needsReview));
});

test('switching to a role that accepts the same tool keeps that evidence', () => {
  let s = setTargetRole(fresh(), 'Data Analyst', opts);
  s = recordAnswer(s, { categoryId: 'technical_foundation', text: 'Python daily.' }, opts);
  s = recordEvidence(s, { subcriterionId: 'tf_python_or_role_tools', level: 3, note: 'Daily Python', sourceAnswerIds: ['r1'], tool: 'python' }, opts);
  s = setTargetRole(s, 'Data Scientist', opts);
  assert.equal(s.evidence.tf_python_or_role_tools.status, 'assessed');
});

test('role names are normalized from free text', () => {
  assert.equal(normalizeRole('I want to be a BI analyst').id, 'bi_analyst');
  assert.equal(normalizeRole('Analytics Engineer').id, 'analytics_engineer');
  assert.equal(normalizeRole("I'm not sure yet").id, 'unsure');
  assert.equal(normalizeRole('data analyst').id, 'data_analyst');
  assert.equal(normalizeRole('business analyst').id, 'business_analyst');
  const other = normalizeRole('Marketing Analytics Specialist');
  assert.equal(other.id, 'other');
  assert.equal(other.label, 'Marketing Analytics Specialist');
});
