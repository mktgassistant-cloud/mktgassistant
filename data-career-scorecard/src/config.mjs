// Loads and validates the JSON configuration. The config directory is the
// single source of truth for category weights and readiness thresholds.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const PROJECT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CONFIG_DIR = join(PROJECT_ROOT, 'config');

function readJson(name, dir = CONFIG_DIR) {
  return JSON.parse(readFileSync(join(dir, name), 'utf8'));
}

export class ConfigError extends Error {}

/**
 * Validate a full config bundle. Throws ConfigError listing every problem.
 */
export function validateConfig(cfg) {
  const errors = [];
  const { scorecard, rubric, readiness, questionBank } = cfg;

  const cats = scorecard.categories || [];
  if (cats.length !== 7) errors.push(`Expected 7 categories, found ${cats.length}.`);
  const total = cats.reduce((s, c) => s + c.max, 0);
  if (total !== 100) errors.push(`Category maximums must total exactly 100, found ${total}.`);
  if (scorecard.totalMax !== 100) errors.push('scorecard.totalMax must be 100.');
  for (const c of cats) {
    if (!Number.isInteger(c.max) || c.max <= 0) errors.push(`Category ${c.id} needs a positive integer max.`);
  }

  // Rubric subcriteria must add up to each preserved category maximum.
  const seen = new Set();
  for (const c of cats) {
    const subs = rubric.categories?.[c.id];
    if (!Array.isArray(subs) || subs.length === 0) {
      errors.push(`Rubric has no subcriteria for ${c.id}.`);
      continue;
    }
    const sum = subs.reduce((s, x) => s + x.max, 0);
    if (sum !== c.max) errors.push(`Rubric subcriteria for ${c.id} total ${sum}, expected ${c.max}.`);
    for (const s of subs) {
      if (seen.has(s.id)) errors.push(`Duplicate subcriterion id ${s.id}.`);
      seen.add(s.id);
      if (!(s.max > 0)) errors.push(`Subcriterion ${s.id} needs a positive max.`);
    }
  }
  for (const id of Object.keys(rubric.categories || {})) {
    if (!cats.find((c) => c.id === id)) errors.push(`Rubric category ${id} is not in scorecard.json.`);
  }

  // Readiness thresholds must be contiguous integers covering 0 to 100.
  const levels = [...(readiness.levels || [])].sort((a, b) => a.min - b.min);
  if (levels.length === 0) errors.push('No readiness levels defined.');
  let expected = 0;
  for (const l of levels) {
    if (l.min !== expected) errors.push(`Readiness level ${l.id} starts at ${l.min}, expected ${expected}.`);
    if (l.max < l.min) errors.push(`Readiness level ${l.id} has max below min.`);
    if (!scorecard.cta?.[l.ctaVariant]) errors.push(`Readiness level ${l.id} uses unknown ctaVariant ${l.ctaVariant}.`);
    expected = l.max + 1;
  }
  if (levels.length && levels[levels.length - 1].max !== 100) errors.push('Readiness levels must end at 100.');

  if (scorecard.bookingUrl !== 'https://datacareerblueprint.com/') {
    errors.push('bookingUrl must be https://datacareerblueprint.com/');
  }
  for (const [k, v] of Object.entries(scorecard.cta || {})) {
    if (!v.includes(scorecard.bookingUrl)) errors.push(`CTA ${k} does not contain the booking URL.`);
  }

  for (const q of questionBank?.questions || []) {
    if (!cats.find((c) => c.id === q.categoryId)) errors.push(`Question ${q.id} has unknown category.`);
    for (const s of q.subcriteria || []) if (!seen.has(s)) errors.push(`Question ${q.id} references unknown subcriterion ${s}.`);
  }

  for (const [roleId, role] of Object.entries(rubric.roles || {})) {
    for (const t of role.acceptedTools || []) {
      if (!rubric.tools?.[t]) errors.push(`Role ${roleId} accepts unknown tool ${t}.`);
    }
  }

  if (errors.length) throw new ConfigError(`Invalid configuration:\n- ${errors.join('\n- ')}`);
  return true;
}

let cached = null;

/** Load (and cache) the validated config bundle. */
export function loadConfig({ dir = CONFIG_DIR, fresh = false } = {}) {
  if (cached && !fresh && dir === CONFIG_DIR) return cached;
  const cfg = {
    scorecard: readJson('scorecard.json', dir),
    rubric: readJson('scoring-rubric.json', dir),
    readiness: readJson('readiness-levels.json', dir),
    questionBank: readJson('question-bank.json', dir),
  };
  validateConfig(cfg);
  // Convenience indexes.
  cfg.categoryById = Object.fromEntries(cfg.scorecard.categories.map((c) => [c.id, c]));
  cfg.categoryOrder = [...cfg.scorecard.categories].sort((a, b) => a.order - b.order).map((c) => c.id);
  cfg.subcriterionById = {};
  for (const [catId, subs] of Object.entries(cfg.rubric.categories)) {
    for (const s of subs) cfg.subcriterionById[s.id] = { ...s, categoryId: catId };
  }
  if (dir === CONFIG_DIR) cached = cfg;
  return cfg;
}
