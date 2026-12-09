// Builds the seven-section final report. Numbers always come from the scoring
// engine. Optional narrative (written by Claude during the session) can
// replace prose fields, and every string passes the guardrails.
import { loadConfig } from '../config.mjs';
import { scoreAll } from '../scoring/score.mjs';
import { rankGaps, nextStepRecommendation, buildActionPlan, roleNoun, templateVars } from './analysis.mjs';
import { CTA_INTRO, LEVEL_PERSONALIZATION, PROVISIONAL_NOTICE, fill } from './templates.mjs';
import { checkDeep, checkEvidenceReferences, checkBookingUrl, GuardrailError, BOOKING_URL } from './guardrails.mjs';

export class ReportError extends Error {}

const NARRATIVE_KEYS = new Set(['levelExplanation', 'rationales', 'gapExplanations', 'nextStepSummary', 'nextBestAction', 'ctaIntro', 'actionPlan']);

function levelLabel(cfg, level) {
  return cfg.rubric.evidenceLevels.find((l) => l.level === level)?.label.toLowerCase();
}

/** Evidence-based default rationale built from the recorded evidence notes. */
export function defaultRationale(catScore, state, cfg = loadConfig()) {
  const clean = (t) => String(t).trim().replace(/[.\s]+$/, '');
  const parts = catScore.subscores.map((s) => {
    const e = state.evidence[s.id];
    if (!e) return `${s.name}: not yet assessed`;
    if (e.status === 'needs_review') return `${s.name}: needs review (${clean(e.reviewReason)})`;
    if (e.level === null) return `${s.name}: unknown (${clean(e.note)})`;
    const sub = e.substitution ? ` using ${cfg.rubric.tools[e.tool]} as a role-relevant substitute` : '';
    return `${s.name}: ${levelLabel(cfg, e.level)}${sub} (${clean(e.note)})`;
  });
  return `${parts.join('; ')}.`;
}

function validateNarrative(narrative, gaps) {
  for (const k of Object.keys(narrative)) {
    if (!NARRATIVE_KEYS.has(k)) throw new ReportError(`Unknown narrative field ${k}. Scores, levels and URLs cannot be overridden.`);
  }
  if (narrative.actionPlan !== undefined) {
    const plan = narrative.actionPlan;
    if (!Array.isArray(plan) || plan.length !== 7) throw new ReportError('Narrative actionPlan must have exactly 7 days.');
    const allowed = new Set([...gaps.slice(0, 2).map((g) => g.categoryId), 'review']);
    plan.forEach((d, i) => {
      for (const f of ['objective', 'action', 'deliverable']) {
        if (typeof d[f] !== 'string' || !d[f].trim()) throw new ReportError(`Action plan day ${i + 1} needs a ${f}.`);
      }
      if (!allowed.has(d.focus)) throw new ReportError(`Action plan day ${i + 1} focuses on ${d.focus}; it must focus on one of the top two gaps or 'review'.`);
    });
  }
}

/**
 * Build the final report object.
 * Options: narrative (object), allowIncomplete (boolean).
 */
export function buildReport(state, { narrative = {}, allowIncomplete = false } = {}) {
  const cfg = loadConfig();
  const evidenceViolations = checkEvidenceReferences(state);
  if (evidenceViolations.length) throw new GuardrailError(evidenceViolations);

  const scored = scoreAll(state.evidence, cfg);
  const assessedAll = cfg.categoryOrder.every((id) =>
    cfg.rubric.categories[id].every((sub) => state.evidence[sub.id] && state.evidence[sub.id].status !== 'needs_review'));
  if (!assessedAll && !allowIncomplete) {
    throw new ReportError('Assessment is incomplete. Finish the remaining categories, or pass allowIncomplete to produce a provisional report.');
  }

  const gaps = rankGaps(scored, state, cfg);
  validateNarrative(narrative, gaps);
  const vars = templateVars(state, cfg);
  const role = roleNoun(state, cfg);

  const best = cfg.categoryOrder
    .map((id) => scored.categories[id])
    .filter((c) => c.unknownSubcriteria.length < c.subscores.length)
    .sort((a, b) => b.ratio - a.ratio)[0];

  const categories = cfg.categoryOrder.map((id) => {
    const c = scored.categories[id];
    return {
      id,
      name: c.name,
      score: c.score,
      max: c.max,
      provisional: c.provisional,
      rationale: narrative.rationales?.[id] || state.rationales?.[id] || defaultRationale(c, state, cfg),
      unknownSubcriteria: c.unknownSubcriteria,
      evidence: c.subscores.map((s) => ({
        subcriterionId: s.id,
        name: s.name,
        level: s.level,
        points: s.points,
        sourceAnswerIds: s.level === null ? [] : [...state.evidence[s.id].sourceAnswerIds],
      })),
      substitutions: c.subscores
        .map((s) => state.evidence[s.id]?.substitution)
        .filter(Boolean),
    };
  });

  const topGaps = gaps.map((g) => ({
    ...g,
    whyItMatters: narrative.gapExplanations?.[g.categoryId]?.whyItMatters || g.whyItMatters,
    closingImpact: narrative.gapExplanations?.[g.categoryId]?.closingImpact || g.closingImpact,
  }));

  const generatedPlan = buildActionPlan(gaps, state, cfg);
  const actionPlan = narrative.actionPlan
    ? narrative.actionPlan.map((d, i) => ({
      day: i + 1,
      focus: d.focus,
      focusName: d.focus === 'review' ? 'Review' : cfg.categoryById[d.focus].name,
      objective: d.objective,
      action: d.action,
      deliverable: d.deliverable,
    }))
    : generatedPlan;

  const ns = nextStepRecommendation(scored, gaps, state, cfg);
  const level = scored.classification;
  const ctaText = cfg.scorecard.cta[level.ctaVariant];
  const ctaIntro = narrative.ctaIntro || fill(CTA_INTRO, { ...vars, role, gap1: gaps[0].name });

  const report = {
    reportVersion: 1,
    product: { ...cfg.scorecard.product },
    sessionId: state.sessionId,
    generatedAt: state.updatedAt,
    targetRole: state.targetRole ? { id: state.targetRole.id, label: state.targetRole.label } : null,
    provisional: scored.provisional || !assessedAll,
    provisionalNotice: scored.provisional || !assessedAll ? PROVISIONAL_NOTICE : null,
    missingInformation: state.missingInformation.map((m) => ({
      ...m,
      name: cfg.subcriterionById[m.subcriterionId].name,
    })),
    overall: { score: scored.total, max: 100 },
    readinessLevel: {
      id: level.id,
      label: level.label,
      range: `${level.min} to ${level.max}`,
      meaning: level.meaning,
      explanation: narrative.levelExplanation
        || fill(LEVEL_PERSONALIZATION, { role, best: best ? best.name : 'not yet clear', gap1: gaps[0].name }),
    },
    categories,
    topGaps,
    actionPlan,
    nextStep: {
      status: ns.status,
      label: ns.label,
      summary: narrative.nextStepSummary || ns.summary,
      nextBestAction: narrative.nextBestAction || ns.nextBestAction,
      gapBreakdown: ns.gapBreakdown,
    },
    cta: {
      variant: level.ctaVariant,
      heading: `Book your ${cfg.scorecard.callName}`,
      intro: ctaIntro,
      text: ctaText,
      url: BOOKING_URL,
    },
    disclaimer: cfg.scorecard.disclaimer,
  };

  const violations = checkDeep(report);
  if (violations.length) throw new GuardrailError(violations);
  if (report.cta.url !== cfg.scorecard.bookingUrl || !checkBookingUrl(report.cta.text)) {
    throw new ReportError('CTA must link only to the configured booking URL.');
  }
  return report;
}

function list(items) {
  return items.length ? items.join(', ') : 'none identified';
}

/** Render the report as Markdown with the seven required sections. */
export function renderMarkdown(report) {
  const L = [];
  L.push(`# ${report.product.name} Results`);
  L.push('');
  if (report.targetRole) L.push(`Target role: ${report.targetRole.label}`, '');
  if (report.provisional) L.push(`> **Provisional result.** ${report.provisionalNotice}`, '');
  L.push('## 1. Overall Data Career Readiness Score', '');
  L.push(`**${report.overall.score}/100**`, '');
  L.push('## 2. Readiness Level', '');
  L.push(`**${report.readinessLevel.label}** (${report.readinessLevel.range})`, '');
  L.push(report.readinessLevel.meaning, '');
  L.push(report.readinessLevel.explanation, '');
  L.push('## 3. Category Score Breakdown', '');
  for (const c of report.categories) {
    L.push(`- **${c.name}: ${c.score}/${c.max}**${c.provisional ? ' (provisional)' : ''}. ${c.rationale}`);
  }
  L.push('');
  L.push('## 4. Top Three Gaps', '');
  for (const g of report.topGaps) {
    L.push(`### ${g.rank}. ${g.name} (${g.type} gap, ${g.severity})`, '');
    L.push(`${g.reasons.join(' ')}`, '');
    L.push(`**Why it matters:** ${g.whyItMatters}`, '');
    L.push(`**What closing it does:** ${g.closingImpact}`, '');
  }
  L.push('## 5. Next Seven-Day Action Plan', '');
  for (const d of report.actionPlan) {
    L.push(`**Day ${d.day} (${d.focusName}): ${d.objective}**`, '');
    L.push(`- Action: ${d.action}`);
    L.push(`- Deliverable: ${d.deliverable}`, '');
  }
  L.push('## 6. Next-Step Recommendation', '');
  L.push(`**${report.nextStep.label}.** ${report.nextStep.summary}`, '');
  L.push(`**Next best action:** ${report.nextStep.nextBestAction}`, '');
  L.push(`- Skill gaps: ${list(report.nextStep.gapBreakdown.skill)}`);
  L.push(`- Positioning gaps: ${list(report.nextStep.gapBreakdown.positioning)}`);
  L.push(`- Job search execution gaps: ${list(report.nextStep.gapBreakdown.execution)}`, '');
  L.push(`## 7. ${report.cta.heading}`, '');
  L.push(report.cta.intro, '');
  L.push(report.cta.text, '');
  L.push('---', '');
  if (report.missingInformation.length) {
    L.push(`Missing information: ${report.missingInformation.map((m) => m.name).join(', ')}.`, '');
  }
  L.push(`*${report.disclaimer}*`, '');
  return L.join('\n');
}

export const REQUIRED_SECTIONS = [
  '## 1. Overall Data Career Readiness Score',
  '## 2. Readiness Level',
  '## 3. Category Score Breakdown',
  '## 4. Top Three Gaps',
  '## 5. Next Seven-Day Action Plan',
  '## 6. Next-Step Recommendation',
  '## 7. Book your FREE Data Career Clarity Call',
];
