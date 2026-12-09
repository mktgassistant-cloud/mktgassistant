// Gap prioritization, next-step recommendation and 7-day action plan.
// These are proposed enhancements that operationalize the original
// methodology's qualitative guidance.
import { loadConfig } from '../config.mjs';
import { CATEGORY_COPY, NEXT_STEP_COPY, REVIEW_DAY, fill } from './templates.mjs';

export function roleProfile(state, cfg = loadConfig()) {
  const id = state?.targetRole?.id || 'unsure';
  return { id, ...(cfg.rubric.roles[id] || cfg.rubric.roles.other) };
}

/** A readable noun for the candidate's target role, used in copy. */
export function roleNoun(state, cfg = loadConfig()) {
  const r = state?.targetRole;
  if (!r || r.id === 'unsure') return 'entry-level analytics';
  if (r.id === 'other') return r.label || 'analytics';
  return cfg.rubric.roles[r.id].label;
}

export function templateVars(state, cfg = loadConfig()) {
  const profile = roleProfile(state, cfg);
  return {
    role: roleNoun(state, cfg),
    sql: profile.toolNames.sql,
    bi: profile.toolNames.bi,
    analysis: profile.toolNames.analysis,
    industry: state?.targetIndustry || 'an industry you know',
  };
}

function severityFor(ratio, cfg) {
  for (const s of cfg.rubric.prioritization.severity) if (ratio < s.belowRatio) return s;
  return cfg.rubric.prioritization.severity.at(-1);
}

/**
 * Rank all categories as potential gaps and return the top three.
 * priority = (pointsMissing / 20) x roleRelevance x (1 + severity)
 *          + missing-evidence boost + dependency bonus
 * The lowest numerical category is not automatically ranked first.
 */
export function rankGaps(scored, state, cfg = loadConfig()) {
  const p = cfg.rubric.prioritization;
  const profile = roleProfile(state, cfg);
  const cats = scored.categories;
  // Upstream map: which categories each category depends on (transitively).
  const upstreamOf = (id, seen = new Set()) => {
    for (const [up, downs] of Object.entries(p.dependencies)) {
      if (downs.includes(id) && !seen.has(up)) { seen.add(up); upstreamOf(up, seen); }
    }
    return seen;
  };
  const ranked = cfg.categoryOrder.map((id) => {
    const c = cats[id];
    const relevance = profile.categoryRelevance?.[id] ?? 1;
    const sev = severityFor(c.ratio, cfg);
    const pointsMissing = c.max - c.score;
    const unknownPoints = c.subscores.filter((s) => s.level === null).reduce((a, s) => a + s.max, 0);
    const blocked = (p.dependencies[id] || []).filter((d) => cats[d].ratio < p.blockedBelowRatio);
    const base = (pointsMissing / 20) * relevance * (1 + sev.value);
    // Only count dependencies when this category itself is weak.
    const dependencyBonus = c.ratio < p.blockedBelowRatio ? blocked.length * p.dependencyBonusPerBlockedCategory : 0;
    const missingBoost = unknownPoints * p.missingEvidenceBoostPerPoint;
    // A gap blocked by a critically weak prerequisite is less actionable first.
    const criticalUpstream = [...upstreamOf(id)].filter((u) => cats[u].ratio < p.criticalBelowRatio);
    const penalty = criticalUpstream.length ? p.upstreamCriticalPenalty : 1;
    const priority = Math.round((base + dependencyBonus + missingBoost) * penalty * 1000) / 1000;

    const reasons = [`Scored ${c.score}/${c.max}.`];
    if (unknownPoints > 0) {
      const names = c.subscores.filter((s) => s.level === null).map((s) => s.name);
      reasons.push(`Missing evidence on: ${names.join(', ')}.`);
    }
    if (dependencyBonus > 0) reasons.push(`Strengthening this also supports: ${blocked.map((d) => cats[d].name).join(', ')}.`);
    if (criticalUpstream.length) reasons.push(`Depends on first strengthening: ${criticalUpstream.map((u) => cats[u].name).join(', ')}.`);
    if (relevance > 1) reasons.push(`Especially relevant for ${roleNoun(state, cfg)} roles.`);
    const weakest = c.subscores
      .filter((s) => s.level !== null && s.level <= 2)
      .sort((a, b) => a.level - b.level || b.max - a.max)
      .slice(0, 2)
      .map((s) => s.name);
    if (weakest.length) reasons.push(`Weakest areas: ${weakest.join(', ')}.`);

    return {
      categoryId: id,
      name: c.name,
      type: p.gapTypes[id],
      severity: sev.label,
      score: c.score,
      max: c.max,
      priority,
      missingEvidence: unknownPoints > 0,
      reasons,
    };
  });
  ranked.sort((a, b) => b.priority - a.priority || cfg.categoryOrder.indexOf(a.categoryId) - cfg.categoryOrder.indexOf(b.categoryId));
  // Dependency ordering: a critically weak prerequisite goes before the gaps it blocks.
  const top = ranked.slice(0, 3);
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < top.length; i += 1) {
      for (let j = i + 1; j < top.length; j += 1) {
        const up = top[j].categoryId;
        if (cats[up].ratio < p.criticalBelowRatio && upstreamOf(top[i].categoryId).has(up)) {
          const [g] = top.splice(j, 1);
          top.splice(i, 0, g);
        }
      }
    }
  }
  const vars = templateVars(state, cfg);
  return top.map((g, i) => ({
    rank: i + 1,
    ...g,
    whyItMatters: fill(CATEGORY_COPY[g.categoryId].whyItMatters, vars),
    closingImpact: fill(CATEGORY_COPY[g.categoryId].closingImpact, vars),
  }));
}

function ratioOf(scored, ids) {
  const s = ids.reduce((a, id) => a + scored.categories[id].score, 0);
  const m = ids.reduce((a, id) => a + scored.categories[id].max, 0);
  return s / m;
}

/** Decide the next-step status and recommendation from the evidence. */
export function nextStepRecommendation(scored, gaps, state, cfg = loadConfig()) {
  const types = cfg.rubric.prioritization.gapTypes;
  const idsOf = (t) => cfg.categoryOrder.filter((id) => types[id] === t);
  const skill = ratioOf(scored, idsOf('skill'));
  const positioning = ratioOf(scored, idsOf('positioning'));
  const execution = ratioOf(scored, idsOf('execution'));
  const allRatios = cfg.categoryOrder.map((id) => scored.categories[id].ratio);
  const total = scored.total;

  let status;
  if (total <= 45) status = 'not_ready_yet';
  else if (skill >= 0.75 && (positioning < 0.55 || execution < 0.5)) status = 'competitive_but_poorly_positioned';
  else if (total >= 81) status = 'competitive_and_ready';
  else if (total >= 66 && allRatios.every((r) => r >= 0.6)) status = 'competitive_and_ready';
  else status = 'close_but_missing_critical_gaps';

  const vars = { ...templateVars(state, cfg), gap1: gaps[0]?.name || 'your top gap' };
  const breakdown = { skill: [], positioning: [], execution: [] };
  for (const id of cfg.categoryOrder) {
    const c = scored.categories[id];
    if (c.ratio < 0.6 || c.provisional) breakdown[types[id]].push(c.name);
  }
  const top = gaps[0] ? CATEGORY_COPY[gaps[0].categoryId].nextBestAction : '';
  return {
    status,
    label: NEXT_STEP_COPY[status].label,
    summary: fill(NEXT_STEP_COPY[status].summary, vars),
    nextBestAction: fill(top, vars),
    gapBreakdown: breakdown,
    ratios: {
      skill: Math.round(skill * 100) / 100,
      positioning: Math.round(positioning * 100) / 100,
      execution: Math.round(execution * 100) / 100,
    },
  };
}

/**
 * Seven focused days: days 1 to 4 on the top gap, days 5 and 6 on the second
 * gap, day 7 to integrate and review. Never seven unrelated activities.
 */
export function buildActionPlan(gaps, state, cfg = loadConfig()) {
  const vars = templateVars(state, cfg);
  const [g1, g2] = gaps;
  if (!g1) throw new Error('At least one gap is required to build an action plan.');
  const p1 = CATEGORY_COPY[g1.categoryId].plan;
  const days = [];
  const push = (gap, step) => days.push({
    day: days.length + 1,
    focus: gap.categoryId,
    focusName: gap.name,
    objective: fill(step.objective, vars),
    action: fill(step.action, vars),
    deliverable: fill(step.deliverable, vars),
  });
  if (g2) {
    p1.slice(0, 4).forEach((s) => push(g1, s));
    CATEGORY_COPY[g2.categoryId].plan.slice(0, 2).forEach((s) => push(g2, s));
  } else {
    p1.slice(0, 6).forEach((s) => push(g1, s));
  }
  const focus = g2 ? `${g1.name} and ${g2.name}` : g1.name;
  days.push({
    day: 7,
    focus: 'review',
    focusName: 'Review',
    objective: fill(REVIEW_DAY.objective, { ...vars, focus }),
    action: fill(REVIEW_DAY.action, { ...vars, focus }),
    deliverable: fill(REVIEW_DAY.deliverable, { ...vars, focus }),
  });
  return days;
}
