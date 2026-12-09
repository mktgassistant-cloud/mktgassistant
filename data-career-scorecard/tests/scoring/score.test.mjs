import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../../src/config.mjs';
import {
  roundHalfUp, scoreSubcriterion, scoreCategory, calculateTotal, classify, scoreAll, ScoringError,
} from '../../src/scoring/score.mjs';
import { uniformEvidence } from '../helpers.mjs';

const cfg = loadConfig();

test('all Level 0 evidence scores 0 overall (Not Ready Yet, not provisional)', () => {
  const r = scoreAll(uniformEvidence(0));
  assert.equal(r.total, 0);
  assert.equal(r.classification.label, 'Not Ready Yet');
  assert.equal(r.provisional, false);
});

test('all Level 4 evidence scores exactly 100 (Strong Candidate)', () => {
  const r = scoreAll(uniformEvidence(4));
  assert.equal(r.total, 100);
  assert.equal(r.classification.label, 'Strong Candidate');
  for (const c of Object.values(r.categories)) assert.equal(c.score, c.max);
});

test('category scores stay within 0 and their maximum at every level', () => {
  for (const level of [0, 1, 2, 3, 4]) {
    const r = scoreAll(uniformEvidence(level));
    for (const c of Object.values(r.categories)) {
      assert.ok(c.score >= 0 && c.score <= c.max, `${c.categoryId} ${c.score}/${c.max} at level ${level}`);
    }
    assert.ok(r.total >= 0 && r.total <= 100);
  }
});

test('subcriterion score is max x level / 4', () => {
  assert.equal(scoreSubcriterion(5, 3), 3.75);
  assert.equal(scoreSubcriterion(2, 1), 0.5);
  assert.equal(scoreSubcriterion(4, 4), 4);
  assert.equal(scoreSubcriterion(3, 0), 0);
  assert.equal(scoreSubcriterion(3, null), 0);
});

const BOUNDARIES = [
  [0, 'Not Ready Yet'], [25, 'Not Ready Yet'],
  [26, 'Foundation Stage'], [45, 'Foundation Stage'],
  [46, 'Building Proof'], [65, 'Building Proof'],
  [66, 'Interview-Ready With Gaps'], [80, 'Interview-Ready With Gaps'],
  [81, 'Strong Candidate'], [100, 'Strong Candidate'],
];

for (const [score, label] of BOUNDARIES) {
  test(`classification boundary ${score} is ${label}`, () => {
    assert.equal(classify(score).label, label);
  });
}

test('every integer 0 to 100 maps to exactly one readiness level', () => {
  for (let i = 0; i <= 100; i += 1) {
    const matches = cfg.readiness.levels.filter((l) => i >= l.min && i <= l.max);
    assert.equal(matches.length, 1, `score ${i}`);
    assert.equal(classify(i).label, matches[0].label);
  }
});

test('boundary totals reached through category scores classify correctly', () => {
  // Build category scores that sum to each boundary value.
  for (const [target, label] of BOUNDARIES) {
    let remaining = target;
    const scores = {};
    for (const id of cfg.categoryOrder) {
      const v = Math.min(cfg.categoryById[id].max, remaining);
      scores[id] = v;
      remaining -= v;
    }
    const total = calculateTotal(scores);
    assert.equal(total, target);
    assert.equal(classify(total).label, label);
  }
});

test('rounding is half up and deterministic', () => {
  assert.equal(roundHalfUp(2.5), 3);
  assert.equal(roundHalfUp(3.75), 4);
  assert.equal(roundHalfUp(11.25), 11);
  assert.equal(roundHalfUp(0.5), 1);
  assert.equal(roundHalfUp(1.4999), 1);
  assert.equal(roundHalfUp(0.1 + 0.2 + 2.2), 3); // 2.5000000000000004
  assert.equal(roundHalfUp(7.4999), 7);
  // Float noise just below .5 is treated as an exact half (tolerance 1e-9).
  assert.equal(roundHalfUp(7.499999999999999), 8);
  assert.equal(roundHalfUp(9.5), 10);
  for (let i = 0; i < 5; i += 1) assert.equal(roundHalfUp(6.5), 7);
});

test('category totals are rounded before summing (not the raw grand total)', () => {
  // Level 1 everywhere: raw per category 2.5, 5, 5, 3.75, 3.75, 2.5, 2.5 (sum 25).
  const r = scoreAll(uniformEvidence(1));
  const rounded = Object.values(r.categories).map((c) => c.score);
  assert.deepEqual(rounded, [3, 5, 5, 4, 4, 3, 3]);
  assert.equal(r.total, 27);
  const rawSum = Object.values(r.categories).reduce((s, c) => s + c.raw, 0);
  assert.equal(rawSum, 25);
  assert.equal(r.classification.label, 'Foundation Stage');
});

test('mixed levels within a category round consistently', () => {
  const ev = {
    tf_spreadsheets: { level: 4 }, // 3
    tf_sql: { level: 3 }, // 3.75
    tf_bi_visualization: { level: 2 }, // 2
    tf_python_or_role_tools: { level: 1 }, // 0.5
    tf_statistics: { level: 2 }, // 1.5
    tf_data_cleaning: { level: 3 }, // 2.25
  };
  const c = scoreCategory('technical_foundation', ev);
  assert.equal(c.raw, 13);
  assert.equal(c.score, 13);
});

test('invalid evidence levels are rejected', () => {
  for (const bad of [5, -1, 2.5, '3', NaN, Infinity, true]) {
    assert.throws(() => scoreSubcriterion(3, bad), ScoringError, `level ${String(bad)}`);
  }
});

test('invalid totals and classifications are rejected', () => {
  for (const bad of [-1, 101, 50.5, '50', null, NaN]) {
    assert.throws(() => classify(bad), ScoringError, `classify ${String(bad)}`);
  }
});

test('calculateTotal rejects out-of-range, non-integer, missing, or unknown categories', () => {
  const base = { career_clarity: 5, technical_foundation: 10, project_proof: 10, data_storytelling: 5, resume_linkedin: 5, interview_readiness: 5, job_search_strategy: 5 };
  assert.equal(calculateTotal(base), 45);
  assert.throws(() => calculateTotal({ ...base, career_clarity: 11 }), /outside 0 to 10/);
  assert.throws(() => calculateTotal({ ...base, project_proof: -1 }), /outside 0 to 20/);
  assert.throws(() => calculateTotal({ ...base, data_storytelling: 4.5 }), /integer/);
  const missing = { ...base };
  delete missing.job_search_strategy;
  assert.throws(() => calculateTotal(missing), /job_search_strategy/);
  assert.throws(() => calculateTotal({ ...base, bonus: 1 }), /Unknown category/);
});

test('unknown subcriteria and categories are rejected', () => {
  assert.throws(() => scoreAll({ made_up: { level: 4 } }), /Unknown subcriterion/);
  assert.throws(() => scoreCategory('charisma', {}), /Unknown category/);
});

test('a total above 100 is impossible', () => {
  const ev = uniformEvidence(4);
  const r = scoreAll(ev);
  assert.ok(r.total <= 100);
});
