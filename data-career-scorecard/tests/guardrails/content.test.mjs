// Static checks on user-facing project content.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { PROJECT_ROOT, loadConfig } from '../../src/config.mjs';
import { checkText } from '../../src/reporting/guardrails.mjs';
import { renderExamples } from '../../scripts/generate-examples.mjs';
import { CATEGORY_COPY, NEXT_STEP_COPY, REVIEW_DAY, PROVISIONAL_NOTICE } from '../../src/reporting/templates.mjs';

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (['node_modules', '.git', '.sessions'].includes(name)) return [];
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

test('no em dashes anywhere in the project files', () => {
  const offenders = walk(PROJECT_ROOT)
    .filter((p) => /\.(md|json|mjs|js|txt|example)$/.test(p) || p.endsWith('.gitignore'))
    .filter((p) => readFileSync(p, 'utf8').includes('\u2014'))
    .map((p) => relative(PROJECT_ROOT, p));
  assert.deepEqual(offenders, []);
});

test('templates and config copy pass every guardrail', () => {
  const cfg = loadConfig();
  const texts = [
    ...Object.values(CATEGORY_COPY).flatMap((c) => [c.whyItMatters, c.closingImpact, c.nextBestAction, ...c.plan.flatMap((p) => [p.objective, p.action, p.deliverable])]),
    ...Object.values(NEXT_STEP_COPY).flatMap((c) => [c.label, c.summary]),
    REVIEW_DAY.objective, REVIEW_DAY.action, REVIEW_DAY.deliverable, PROVISIONAL_NOTICE,
    cfg.scorecard.openingMessage, cfg.scorecard.disclaimer, ...Object.values(cfg.scorecard.cta),
    ...cfg.readiness.levels.map((l) => l.meaning),
  ];
  for (const t of texts) assert.deepEqual(checkText(t), [], t);
});

test('examples are clearly labeled fictional, guardrail-clean, and in sync with the generator', () => {
  for (const { file, content } of renderExamples()) {
    const onDisk = readFileSync(join(PROJECT_ROOT, 'examples', file), 'utf8');
    assert.equal(onDisk, content, `${file} is stale; run npm run examples`);
    assert.match(onDisk.split('\n').slice(0, 5).join('\n'), /FICTIONAL/);
    assert.deepEqual(checkText(onDisk), [], file);
  }
});

test('knowledge directory holds only the placeholder README (no fabricated source documents)', () => {
  const files = readdirSync(join(PROJECT_ROOT, 'knowledge')).filter((f) => !f.startsWith('.'));
  assert.deepEqual(files, ['README.md']);
});
