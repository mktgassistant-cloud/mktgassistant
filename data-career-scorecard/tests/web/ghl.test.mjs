// The GoHighLevel page must score exactly like the engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { PROJECT_ROOT, loadConfig } from '../../src/config.mjs';
import { buildReport } from '../../src/reporting/report.mjs';
import { checkText } from '../../src/reporting/guardrails.mjs';
import { buildGhl, ghlData, GHL_OUTPUT } from '../../scripts/build-ghl.mjs';
import { CANDIDATES, buildCandidate } from '../fixtures/candidates.mjs';
import { uniformEvidence } from '../helpers.mjs';

const cfg = loadConfig();
const data = ghlData();
const ctx = vm.createContext({});
vm.runInContext(`${readFileSync(join(PROJECT_ROOT, 'web', 'ghl', 'core.js'), 'utf8')}; this.createScorecard = createScorecard;`, ctx);
const sc = ctx.createScorecard(JSON.parse(JSON.stringify(data)));

const levelsOf = (state) => Object.fromEntries(Object.keys(cfg.subcriterionById).map((id) => {
  const e = state.evidence[id];
  return [id, e && e.status !== 'needs_review' ? e.level : null];
}));

for (const def of Object.values(CANDIDATES)) {
  test(`GHL page matches the engine: ${def.title}`, () => {
    const state = buildCandidate(def);
    const report = buildReport(state);
    const r = sc.evaluate(levelsOf(state), state.targetRole.id, state.targetIndustry);
    assert.equal(r.total, report.overall.score);
    assert.deepEqual(r.categories.map((c) => c.score), report.categories.map((c) => c.score));
    assert.equal(r.level.label, report.readinessLevel.label);
    assert.equal(r.provisional, report.provisional);
    assert.equal(r.levelExplanation, report.readinessLevel.explanation);
    assert.deepEqual(r.gaps.map((g) => g.categoryId), report.topGaps.map((g) => g.categoryId));
    assert.deepEqual(r.gaps.map((g) => g.priority), report.topGaps.map((g) => g.priority));
    assert.deepEqual(r.gaps.map((g) => g.whyItMatters), report.topGaps.map((g) => g.whyItMatters));
    assert.deepEqual(JSON.parse(JSON.stringify(r.plan)), report.actionPlan);
    assert.equal(r.next.status, report.nextStep.status);
    assert.equal(r.next.summary, report.nextStep.summary);
    assert.equal(r.next.nextBestAction, report.nextStep.nextBestAction);
    assert.deepEqual(JSON.parse(JSON.stringify(r.next.gapBreakdown)), report.nextStep.gapBreakdown);
    assert.equal(r.cta.variant, report.cta.variant);
    assert.equal(r.cta.intro, report.cta.intro);
    assert.equal(r.cta.text, report.cta.text);
    assert.equal(r.cta.url, 'https://datacareerblueprint.com/');
  });
}

test('GHL page scores 0 and 100 at the extremes', () => {
  const lv = (l) => Object.fromEntries(Object.entries(uniformEvidence(l)).map(([k, v]) => [k, v.level]));
  assert.equal(sc.evaluate(lv(0), 'data_analyst').total, 0);
  assert.equal(sc.evaluate(lv(4), 'data_analyst').total, 100);
  assert.equal(sc.evaluate(lv(4), 'data_analyst').level.label, 'Strong Candidate');
  assert.equal(sc.evaluate(lv(null), 'unsure').provisional, true);
});

test('GHL quiz has exactly one question per rubric subcriterion with five levels each', () => {
  const ids = data.quiz.questions.map((q) => q.id).sort();
  assert.deepEqual(ids, Object.keys(cfg.subcriterionById).sort());
  for (const q of data.quiz.questions) assert.equal(q.options.length, 5, q.id);
  assert.deepEqual(data.quiz.roles.map((r) => r.id).sort(), Object.keys(cfg.rubric.roles).filter((r) => r !== 'other').sort());
});

test('GHL quiz copy passes the guardrails', () => {
  const texts = data.quiz.questions.flatMap((q) => [q.text, q.textUnsure, ...q.options]).filter(Boolean);
  texts.push(...Object.values(data.quiz.sectionIntros));
  for (const t of texts) assert.deepEqual(checkText(t), [], t);
});

test('GHL block is up to date, free of em dashes, and links only to approved destinations', () => {
  const html = readFileSync(GHL_OUTPUT, 'utf8');
  assert.equal(html, buildGhl(), 'web/ghl/ghl-custom-html.html is stale; run npm run build:ghl');
  assert.ok(!html.includes('\u2014'), 'em dash found');
  assert.ok(html.includes(cfg.scorecard.openingMessage.replace(/\n/g, '\\n')), 'opening message embedded exactly');
  const urls = [...new Set(html.match(/https?:\/\/[a-z0-9.-]+/gi))].sort();
  assert.deepEqual(urls, ['https://datacareerblueprint.com', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com', 'https://go.datacareerblueprint.com']);
  for (const p of ['Book My FREE Clarity Call', 'scorecard_answers']) assert.ok(html.includes(p), p);
});
