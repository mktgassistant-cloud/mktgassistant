// Structured assessment state. Every function returns a new state object and
// records an audit entry in state.history, so earlier responses are never
// changed silently.
import { randomUUID } from 'node:crypto';
import { loadConfig } from '../config.mjs';
import { assertLevel, scoreAll, ScoringError } from '../scoring/score.mjs';
import { rankGaps, nextStepRecommendation, buildActionPlan } from '../reporting/analysis.mjs';
import { checkDeep, GuardrailError } from '../reporting/guardrails.mjs';

export const STATE_SCHEMA_VERSION = 1;

const clone = (x) => structuredClone(x);
const stamp = (opts) => opts?.now || new Date().toISOString();

export function createState({ sessionId, now, consentToStore = false } = {}) {
  const cfg = loadConfig();
  const at = now || new Date().toISOString();
  const state = {
    schemaVersion: STATE_SCHEMA_VERSION,
    sessionId: sessionId || randomUUID(),
    version: cfg.scorecard.product.version,
    rubricVersion: cfg.rubric.version,
    createdAt: at,
    updatedAt: at,
    consent: { storeState: Boolean(consentToStore) },
    targetRole: null,
    roleHistory: [],
    background: null,
    industryExperience: null,
    targetIndustry: null,
    currentCategory: cfg.categoryOrder[0],
    responses: [],
    evidence: {},
    missingInformation: [],
    categoryScores: {},
    rationales: {},
    completion: { status: 'in_progress', assessedCategories: [] },
    provisional: true,
    overallScore: null,
    classification: null,
    topGaps: [],
    actionPlan: [],
    nextStep: null,
    history: [],
  };
  return computeState(state, cfg);
}

/** Match free text such as "I want to be a BI analyst" to a configured role. */
export function normalizeRole(input, cfg = loadConfig()) {
  if (typeof input !== 'string' || !input.trim()) throw new ScoringError('Target role must be a non-empty string.');
  const raw = input.trim();
  const lower = raw.toLowerCase().replace(/[_-]/g, ' ');
  if (cfg.rubric.roles[raw]) return { id: raw, label: cfg.rubric.roles[raw].label, raw };
  const candidates = [];
  for (const [id, r] of Object.entries(cfg.rubric.roles)) {
    for (const a of [r.label.toLowerCase(), ...r.aliases]) {
      if (!a) continue;
      const re = new RegExp(`(^|[^a-z])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i');
      if (re.test(lower)) candidates.push({ id, len: a.length });
    }
  }
  candidates.sort((a, b) => b.len - a.len);
  if (candidates.length) {
    const id = candidates[0].id;
    return { id, label: cfg.rubric.roles[id].label, raw };
  }
  return { id: 'other', label: raw, raw };
}

function log(state, type, detail, opts) {
  state.history.push({ at: stamp(opts), type, detail });
}

function guard(value, path) {
  const v = checkDeep(value, path);
  if (v.length) throw new GuardrailError(v);
}

export function recordAnswer(state, { questionId = null, categoryId, text, id } = {}, opts) {
  const cfg = loadConfig();
  if (!cfg.categoryById[categoryId]) throw new ScoringError(`Unknown category ${categoryId}.`);
  if (questionId && !cfg.questionBank.questions.find((q) => q.id === questionId)) {
    throw new ScoringError(`Unknown question ${questionId}.`);
  }
  if (typeof text !== 'string' || !text.trim()) throw new ScoringError('Answer text must be a non-empty string.');
  const s = clone(state);
  const rid = id || `r${s.responses.length + 1}`;
  if (s.responses.some((r) => r.id === rid)) throw new ScoringError(`Response id ${rid} already exists.`);
  s.responses.push({ id: rid, questionId, categoryId, text: text.trim(), at: stamp(opts), status: 'active' });
  log(s, 'answer_recorded', { responseId: rid, questionId, categoryId }, opts);
  s.updatedAt = stamp(opts);
  return computeState(s, cfg);
}

function acceptedTools(state, cfg) {
  const id = state.targetRole?.id || 'unsure';
  return (cfg.rubric.roles[id] || cfg.rubric.roles.other).acceptedTools;
}

/**
 * Record evidence for one subcriterion.
 * level: 0 to 4, or null for unknown (kept separate from Level 0).
 * Scored evidence must cite real, active responses (no fabricated evidence).
 */
export function recordEvidence(state, { subcriterionId, level, note, sourceAnswerIds = [], tool } = {}, opts) {
  const cfg = loadConfig();
  const sub = cfg.subcriterionById[subcriterionId];
  if (!sub) throw new ScoringError(`Unknown subcriterion ${subcriterionId}.`);
  if (level === undefined) throw new ScoringError('Evidence level is required (use null for unknown).');
  assertLevel(level);
  if (typeof note !== 'string' || !note.trim()) throw new ScoringError(`Evidence for ${subcriterionId} needs a short note.`);
  guard(note, `evidence.${subcriterionId}.note`);
  if (!Array.isArray(sourceAnswerIds)) throw new ScoringError('sourceAnswerIds must be an array.');
  if (level !== null && sourceAnswerIds.length === 0) {
    throw new ScoringError(`Scored evidence for ${subcriterionId} must cite at least one candidate response.`);
  }
  for (const rid of sourceAnswerIds) {
    const r = state.responses.find((x) => x.id === rid);
    if (!r) throw new ScoringError(`Evidence for ${subcriterionId} cites unknown response ${rid}.`);
    if (r.status !== 'active') throw new ScoringError(`Evidence for ${subcriterionId} cites superseded response ${rid}.`);
  }

  const entry = { level, note: note.trim(), sourceAnswerIds: [...sourceAnswerIds], status: level === null ? 'unknown' : 'assessed' };
  if (sub.roleTools) {
    if (level !== null && level > 0) {
      if (!tool) throw new ScoringError(`Evidence for ${subcriterionId} must name the tool used (for example python, r, dax, dbt).`);
      const accepted = acceptedTools(state, cfg);
      if (!accepted.includes(tool)) {
        throw new ScoringError(`Tool ${tool} is not an accepted substitute for ${state.targetRole?.label || 'this role'}. Accepted: ${accepted.join(', ')}.`);
      }
    }
    if (tool) {
      entry.tool = tool;
      if (tool !== 'python') {
        entry.substitution = {
          standard: 'python',
          substitute: tool,
          reason: `${cfg.rubric.tools[tool]} accepted for ${state.targetRole?.label || 'the current target role'}; scored on the same 0 to 4 evidence levels.`,
        };
      }
    }
  }

  const s = clone(state);
  const previous = s.evidence[subcriterionId];
  s.evidence[subcriterionId] = entry;
  log(s, previous ? 'evidence_updated' : 'evidence_recorded', {
    subcriterionId,
    level,
    previousLevel: previous ? previous.level : undefined,
    tool: entry.tool,
  }, opts);
  s.updatedAt = stamp(opts);
  return computeState(s, cfg);
}

/**
 * Change an earlier answer. The original stays in the record (status
 * 'superseded'). Evidence that relied on it is either updated with the
 * supplied evidenceUpdates or flagged 'needs_review' until reassessed.
 */
export function changeAnswer(state, responseId, newText, { evidenceUpdates = [], id } = {}, opts) {
  const cfg = loadConfig();
  const old = state.responses.find((r) => r.id === responseId);
  if (!old) throw new ScoringError(`Unknown response ${responseId}.`);
  if (old.status !== 'active') throw new ScoringError(`Response ${responseId} was already superseded.`);
  let s = recordAnswer(state, { questionId: old.questionId, categoryId: old.categoryId, text: newText, id }, opts);
  const newId = s.responses.at(-1).id;
  const prev = s.responses.find((r) => r.id === responseId);
  prev.status = 'superseded';
  prev.supersededBy = newId;
  s.responses.at(-1).supersedes = responseId;
  log(s, 'answer_changed', { from: responseId, to: newId }, opts);

  const updated = new Set();
  for (const u of evidenceUpdates) {
    s = recordEvidence(s, { ...u, sourceAnswerIds: u.sourceAnswerIds || [newId] }, opts);
    updated.add(u.subcriterionId);
  }
  s = clone(s);
  for (const [subId, e] of Object.entries(s.evidence)) {
    if (updated.has(subId) || !e.sourceAnswerIds.includes(responseId)) continue;
    s.evidence[subId] = { ...e, status: 'needs_review', previousLevel: e.level, reviewReason: `Source answer ${responseId} was changed.` };
    log(s, 'evidence_flagged_for_review', { subcriterionId: subId, reason: 'source answer changed' }, opts);
  }
  s.updatedAt = stamp(opts);
  return computeState(s, cfg);
}

/** Set or change the target role and re-evaluate role-dependent criteria. */
export function setTargetRole(state, roleInput, opts) {
  const cfg = loadConfig();
  const role = normalizeRole(roleInput, cfg);
  const s = clone(state);
  const prev = s.targetRole;
  if (prev && prev.id === role.id && prev.label === role.label) return state;
  s.targetRole = role;
  if (prev) s.roleHistory.push({ at: stamp(opts), from: prev, to: role });
  log(s, prev ? 'target_role_changed' : 'target_role_set', { from: prev?.id ?? null, to: role.id }, opts);

  if (prev && prev.id !== role.id) {
    const accepted = (cfg.rubric.roles[role.id] || cfg.rubric.roles.other).acceptedTools;
    for (const [subId, e] of Object.entries(s.evidence)) {
      const sub = cfg.subcriterionById[subId];
      if (!sub.roleDependent || e.status === 'needs_review') continue;
      if (sub.roleTools) {
        if (!e.tool || accepted.includes(e.tool)) {
          if (e.substitution) {
            e.substitution.reason = `${cfg.rubric.tools[e.tool]} accepted for ${role.label}; scored on the same 0 to 4 evidence levels.`;
          }
          log(s, 'role_dependent_evidence_kept', { subcriterionId: subId, tool: e.tool ?? null }, opts);
          continue;
        }
      }
      s.evidence[subId] = {
        ...e,
        status: 'needs_review',
        previousLevel: e.level,
        reviewReason: `Target role changed from ${prev.label} to ${role.label}.`,
      };
      log(s, 'evidence_flagged_for_review', { subcriterionId: subId, reason: 'target role changed' }, opts);
    }
  }
  s.updatedAt = stamp(opts);
  return computeState(s, cfg);
}

/** Record background, industry experience or target industry. */
export function setProfile(state, fields = {}, opts) {
  const allowed = ['background', 'industryExperience', 'targetIndustry'];
  const s = clone(state);
  for (const [k, v] of Object.entries(fields)) {
    if (!allowed.includes(k)) throw new ScoringError(`Unknown profile field ${k}.`);
    if (v !== null && (typeof v !== 'string' || !v.trim())) throw new ScoringError(`${k} must be a non-empty string or null.`);
    guard(v, k);
    if (s[k] !== v) {
      log(s, 'profile_updated', { field: k, previous: s[k], value: v }, opts);
      s[k] = v;
    }
  }
  s.updatedAt = stamp(opts);
  return computeState(s, loadConfig());
}

/** Store a candidate-specific rationale for a category score. */
export function setRationale(state, categoryId, text, opts) {
  const cfg = loadConfig();
  if (!cfg.categoryById[categoryId]) throw new ScoringError(`Unknown category ${categoryId}.`);
  if (typeof text !== 'string' || !text.trim()) throw new ScoringError('Rationale must be a non-empty string.');
  guard(text, `rationales.${categoryId}`);
  const s = clone(state);
  s.rationales[categoryId] = text.trim();
  log(s, 'rationale_set', { categoryId }, opts);
  s.updatedAt = stamp(opts);
  return s;
}

function categoryAssessed(state, catId, cfg) {
  return cfg.rubric.categories[catId].every((sub) => {
    const e = state.evidence[sub.id];
    return e && e.status !== 'needs_review';
  });
}

/** Recalculate every derived field from responses and evidence. */
export function computeState(state, cfg = loadConfig()) {
  const s = state;
  const scored = scoreAll(s.evidence, cfg);
  s.categoryScores = Object.fromEntries(cfg.categoryOrder.map((id) => [id, scored.categories[id].score]));
  s.overallScore = scored.total;
  s.classification = { id: scored.classification.id, label: scored.classification.label };
  s.provisional = scored.provisional;

  s.missingInformation = [];
  for (const catId of cfg.categoryOrder) {
    for (const sub of cfg.rubric.categories[catId]) {
      const e = s.evidence[sub.id];
      if (!e) s.missingInformation.push({ subcriterionId: sub.id, categoryId: catId, reason: 'not_yet_asked' });
      else if (e.status === 'needs_review') s.missingInformation.push({ subcriterionId: sub.id, categoryId: catId, reason: 'needs_review' });
      else if (e.level === null) s.missingInformation.push({ subcriterionId: sub.id, categoryId: catId, reason: 'unknown' });
    }
  }

  const assessed = cfg.categoryOrder.filter((id) => categoryAssessed(s, id, cfg));
  s.completion = {
    status: assessed.length === cfg.categoryOrder.length ? 'complete' : 'in_progress',
    assessedCategories: assessed,
  };
  s.currentCategory = cfg.categoryOrder.find((id) => !assessed.includes(id)) || null;

  const fullGaps = rankGaps(scored, s, cfg);
  s.topGaps = fullGaps.map(({ rank, categoryId, name, type, severity, score, max, priority }) => ({
    rank, categoryId, name, type, severity, score, max, priority,
  }));
  s.actionPlan = buildActionPlan(fullGaps, s, cfg);
  const ns = nextStepRecommendation(scored, fullGaps, s, cfg);
  s.nextStep = { status: ns.status, label: ns.label };
  return s;
}

/**
 * What to ask next: the current category, the subcriteria still needing
 * evidence, and the question-bank prompts not already answered.
 */
export function nextQuestions(state, cfg = loadConfig()) {
  if (!state.currentCategory) {
    return { complete: true, categoryId: null, message: 'All seven categories are assessed. Generate the report.' };
  }
  const catId = state.currentCategory;
  const pending = cfg.rubric.categories[catId]
    .filter((sub) => {
      const e = state.evidence[sub.id];
      return !e || e.status === 'needs_review';
    })
    .map((sub) => ({ id: sub.id, name: sub.name, needsReview: state.evidence[sub.id]?.status === 'needs_review', reviewReason: state.evidence[sub.id]?.reviewReason }));
  const pendingIds = new Set(pending.map((p) => p.id));
  const answered = new Set(state.responses.filter((r) => r.status === 'active' && r.questionId).map((r) => r.questionId));
  const role = state.targetRole?.id || 'unsure';
  const tools = (cfg.rubric.roles[role] || cfg.rubric.roles.other).acceptedTools.map((t) => cfg.rubric.tools[t]);
  const questions = cfg.questionBank.questions
    .filter((q) => q.categoryId === catId)
    .filter((q) => !answered.has(q.id))
    .filter((q) => !(q.stateField && state[q.stateField]))
    .filter((q) => q.subcriteria.some((id) => pendingIds.has(id)))
    .map((q) => ({
      id: q.id,
      text: q.roleAdaptive ? `Have you used ${tools.slice(0, -1).join(', ')}${tools.length > 1 ? ' or ' : ''}${tools.at(-1)} in a practical task?` : q.text,
      subcriteria: q.subcriteria,
    }));
  return {
    complete: false,
    categoryId: catId,
    categoryName: cfg.categoryById[catId].name,
    progress: `${state.completion.assessedCategories.length} of ${cfg.categoryOrder.length} categories assessed`,
    pendingSubcriteria: pending,
    questions,
  };
}
