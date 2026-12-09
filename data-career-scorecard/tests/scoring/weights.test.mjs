import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig, validateConfig, ConfigError } from '../../src/config.mjs';

const cfg = loadConfig();

test('category weights total exactly 100', () => {
  const total = cfg.scorecard.categories.reduce((s, c) => s + c.max, 0);
  assert.equal(total, 100);
});

test('the seven preserved categories and maximums are exact', () => {
  const byName = Object.fromEntries(cfg.scorecard.categories.map((c) => [c.name, c.max]));
  assert.deepEqual(byName, {
    'Career Clarity': 10,
    'Technical Foundation': 20,
    'Project Proof': 20,
    'Data Storytelling': 15,
    'Resume and LinkedIn Positioning': 15,
    'Interview Readiness': 10,
    'Job Search Strategy': 10,
  });
});

test('rubric subcriteria add up to each category maximum', () => {
  for (const c of cfg.scorecard.categories) {
    const sum = cfg.rubric.categories[c.id].reduce((s, x) => s + x.max, 0);
    assert.equal(sum, c.max, c.id);
  }
});

test('rubric is stored separately and marked proposed', () => {
  assert.equal(cfg.rubric.status, 'proposed');
  assert.equal(cfg.scorecard.methodologyStatus, 'preserved');
});

test('readiness levels use the exact labels and inclusive ranges', () => {
  const levels = cfg.readiness.levels.map((l) => [l.label, l.min, l.max]);
  assert.deepEqual(levels, [
    ['Not Ready Yet', 0, 25],
    ['Foundation Stage', 26, 45],
    ['Building Proof', 46, 65],
    ['Interview-Ready With Gaps', 66, 80],
    ['Strong Candidate', 81, 100],
  ]);
});

test('config validation rejects weights that do not total 100', () => {
  const bad = structuredClone({ scorecard: cfg.scorecard, rubric: cfg.rubric, readiness: cfg.readiness, questionBank: cfg.questionBank });
  bad.scorecard.categories[0].max = 9;
  assert.throws(() => validateConfig(bad), ConfigError);
});

test('config validation rejects gaps or overlaps in readiness thresholds', () => {
  const bad = structuredClone({ scorecard: cfg.scorecard, rubric: cfg.rubric, readiness: cfg.readiness, questionBank: cfg.questionBank });
  bad.readiness.levels[1].min = 27;
  assert.throws(() => validateConfig(bad), /starts at 27, expected 26/);
  const bad2 = structuredClone({ scorecard: cfg.scorecard, rubric: cfg.rubric, readiness: cfg.readiness, questionBank: cfg.questionBank });
  bad2.readiness.levels[4].max = 99;
  assert.throws(() => validateConfig(bad2), /end at 100/);
});

test('config validation rejects rubric points that drift from category weights', () => {
  const bad = structuredClone({ scorecard: cfg.scorecard, rubric: cfg.rubric, readiness: cfg.readiness, questionBank: cfg.questionBank });
  bad.rubric.categories.technical_foundation[0].max = 4;
  assert.throws(() => validateConfig(bad), /technical_foundation total 21, expected 20/);
});

test('config validation rejects a wrong booking URL', () => {
  const bad = structuredClone({ scorecard: cfg.scorecard, rubric: cfg.rubric, readiness: cfg.readiness, questionBank: cfg.questionBank });
  bad.scorecard.bookingUrl = 'https://example.com/';
  assert.throws(() => validateConfig(bad), /bookingUrl/);
});
