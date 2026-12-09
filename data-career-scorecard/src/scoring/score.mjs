// Deterministic scoring engine. All totals and classifications are computed
// here, never by the language model.
import { loadConfig } from '../config.mjs';

export class ScoringError extends Error {}

const EPS = 1e-9;

/** Round half up (2.5 -> 3, 11.25 -> 11), with a small float tolerance. */
export function roundHalfUp(x) {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new ScoringError(`Cannot round ${x}.`);
  return Math.floor(x + 0.5 + EPS);
}

/** Validate an evidence level. null means unknown evidence (not Level 0). */
export function assertLevel(level) {
  if (level === null) return;
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 4) {
    throw new ScoringError(`Evidence level must be an integer from 0 to 4, or null for unknown. Got ${JSON.stringify(level)}.`);
  }
}

/** Raw points for one subcriterion: max x level / 4. Unknown scores 0. */
export function scoreSubcriterion(max, level) {
  if (typeof max !== 'number' || !(max > 0)) throw new ScoringError(`Invalid subcriterion max ${max}.`);
  assertLevel(level);
  if (level === null) return 0;
  return (max * level) / 4;
}

/**
 * Score one category from an evidence map { subcriterionId: { level, status } }.
 * An entry with status 'needs_review' or a missing entry counts as unknown.
 */
export function scoreCategory(categoryId, evidence = {}, cfg = loadConfig()) {
  const cat = cfg.categoryById[categoryId];
  if (!cat) throw new ScoringError(`Unknown category ${categoryId}.`);
  const subs = cfg.rubric.categories[categoryId];
  let raw = 0;
  let knownMax = 0;
  const unknown = [];
  const subscores = [];
  for (const s of subs) {
    const e = evidence[s.id];
    const usable = e && e.status !== 'needs_review' && e.level !== null && e.level !== undefined;
    if (e && e.level !== undefined) assertLevel(e.level);
    const level = usable ? e.level : null;
    const points = scoreSubcriterion(s.max, level);
    raw += points;
    if (level === null) unknown.push(s.id);
    else knownMax += s.max;
    subscores.push({ id: s.id, name: s.name, max: s.max, level, points });
  }
  const score = Math.min(cat.max, Math.max(0, roundHalfUp(raw)));
  return {
    categoryId,
    name: cat.name,
    max: cat.max,
    raw,
    score,
    ratio: score / cat.max,
    knownMax,
    unknownSubcriteria: unknown,
    provisional: unknown.length > 0,
    subscores,
  };
}

/** Sum rounded category scores, enforcing bounds. Returns an integer 0..100. */
export function calculateTotal(categoryScores, cfg = loadConfig()) {
  let total = 0;
  for (const catId of cfg.categoryOrder) {
    const entry = categoryScores[catId];
    const value = typeof entry === 'number' ? entry : entry?.score;
    const max = cfg.categoryById[catId].max;
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      throw new ScoringError(`Category ${catId} needs an integer score, got ${JSON.stringify(value)}.`);
    }
    if (value < 0 || value > max) throw new ScoringError(`Category ${catId} score ${value} is outside 0 to ${max}.`);
    total += value;
  }
  for (const k of Object.keys(categoryScores)) {
    if (!cfg.categoryById[k]) throw new ScoringError(`Unknown category ${k}.`);
  }
  if (total > 100) throw new ScoringError(`Total ${total} exceeds 100.`);
  return total;
}

/** Map a total score to its readiness level (inclusive ranges). */
export function classify(total, cfg = loadConfig()) {
  if (typeof total !== 'number' || !Number.isInteger(total) || total < 0 || total > 100) {
    throw new ScoringError(`Total must be an integer from 0 to 100, got ${JSON.stringify(total)}.`);
  }
  const level = cfg.readiness.levels.find((l) => total >= l.min && total <= l.max);
  if (!level) throw new ScoringError(`No readiness level covers ${total}.`);
  return { id: level.id, label: level.label, min: level.min, max: level.max, ctaVariant: level.ctaVariant, meaning: level.meaning };
}

/** Score every category and the overall result from an evidence map. */
export function scoreAll(evidence = {}, cfg = loadConfig()) {
  for (const id of Object.keys(evidence)) {
    if (!cfg.subcriterionById[id]) throw new ScoringError(`Unknown subcriterion ${id}.`);
  }
  const categories = {};
  for (const catId of cfg.categoryOrder) categories[catId] = scoreCategory(catId, evidence, cfg);
  const total = calculateTotal(categories, cfg);
  const provisional = Object.values(categories).some((c) => c.provisional);
  return { categories, total, classification: classify(total, cfg), provisional };
}
