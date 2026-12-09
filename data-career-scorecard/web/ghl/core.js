/* Data Career Readiness Scorecard: browser scoring core.
   A port of src/scoring, src/reporting/analysis and the report logic.
   Data (weights, thresholds, rubric, copy) is injected at build time from
   config/ and src/reporting/templates.mjs. tests/web/ghl.test.mjs checks that
   this file produces the same results as the engine. */
function createScorecard(D) {
  "use strict";
  var order = D.categories.slice().sort(function (a, b) { return a.order - b.order; }).map(function (c) { return c.id; });
  var catById = {};
  D.categories.forEach(function (c) { catById[c.id] = c; });
  var P = D.rubric.prioritization;

  function roundHalfUp(x) { return Math.floor(x + 0.5 + 1e-9); }
  function fill(t, v) {
    return t.replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined && v[k] !== null ? String(v[k]) : m; });
  }
  function profile(role) { return D.rubric.roles[role || "unsure"] || D.rubric.roles.other; }
  function roleNoun(role) {
    if (!role || role === "unsure") return "entry-level analytics";
    return profile(role).label;
  }
  function vars(role, industry) {
    var p = profile(role);
    return { role: roleNoun(role), sql: p.toolNames.sql, bi: p.toolNames.bi, analysis: p.toolNames.analysis, industry: industry || "an industry you know" };
  }
  function toolList(role) {
    var names = profile(role).acceptedTools.map(function (t) { return D.rubric.tools[t]; });
    if (names.length < 2) return names[0] || "";
    return names.slice(0, -1).join(", ") + " or " + names[names.length - 1];
  }

  /* levels: { subcriterionId: 0..4 | null }. Missing ids count as unknown. */
  function scoreAll(levels) {
    var cats = {}, total = 0, provisional = false;
    order.forEach(function (id) {
      var raw = 0, unknown = [], subscores = [];
      D.rubric.categories[id].forEach(function (s) {
        var l = levels[s.id];
        if (l === undefined) l = null;
        if (l !== null && !(typeof l === "number" && l % 1 === 0 && l >= 0 && l <= 4)) throw new Error("Invalid level for " + s.id);
        if (l === null) unknown.push(s.id); else raw += (s.max * l) / 4;
        subscores.push({ id: s.id, name: s.name, max: s.max, level: l });
      });
      var max = catById[id].max;
      var score = Math.min(max, Math.max(0, roundHalfUp(raw)));
      cats[id] = { categoryId: id, name: catById[id].name, max: max, raw: raw, score: score, ratio: score / max, unknownSubcriteria: unknown, provisional: unknown.length > 0, subscores: subscores };
      total += score;
      if (unknown.length) provisional = true;
    });
    var level = D.levels.filter(function (l) { return total >= l.min && total <= l.max; })[0];
    return { categories: cats, total: total, classification: level, provisional: provisional };
  }

  function severityFor(ratio) {
    for (var i = 0; i < P.severity.length; i++) if (ratio < P.severity[i].belowRatio) return P.severity[i];
    return P.severity[P.severity.length - 1];
  }
  function upstreamOf(id, seen) {
    seen = seen || {};
    Object.keys(P.dependencies).forEach(function (up) {
      if (P.dependencies[up].indexOf(id) !== -1 && !seen[up]) { seen[up] = true; upstreamOf(up, seen); }
    });
    return seen;
  }

  function rankGaps(scored, role, industry) {
    var cats = scored.categories, prof = profile(role);
    var ranked = order.map(function (id) {
      var c = cats[id];
      var relevance = (prof.categoryRelevance && prof.categoryRelevance[id]) || 1;
      var sev = severityFor(c.ratio);
      var pointsMissing = c.max - c.score;
      var unknownSubs = c.subscores.filter(function (s) { return s.level === null; });
      var unknownPoints = unknownSubs.reduce(function (a, s) { return a + s.max; }, 0);
      var blocked = (P.dependencies[id] || []).filter(function (d) { return cats[d].ratio < P.blockedBelowRatio; });
      var base = (pointsMissing / 20) * relevance * (1 + sev.value);
      var dependencyBonus = c.ratio < P.blockedBelowRatio ? blocked.length * P.dependencyBonusPerBlockedCategory : 0;
      var missingBoost = unknownPoints * P.missingEvidenceBoostPerPoint;
      var ups = upstreamOf(id);
      var criticalUpstream = Object.keys(ups).filter(function (u) { return cats[u].ratio < P.criticalBelowRatio; });
      var penalty = criticalUpstream.length ? P.upstreamCriticalPenalty : 1;
      var priority = Math.round((base + dependencyBonus + missingBoost) * penalty * 1000) / 1000;
      var weakest = c.subscores.filter(function (s) { return s.level !== null && s.level <= 2; })
        .sort(function (a, b) { return a.level - b.level || b.max - a.max; }).slice(0, 2).map(function (s) { return s.name; });
      return {
        categoryId: id, name: c.name, type: P.gapTypes[id], severity: sev.label, score: c.score, max: c.max, priority: priority,
        missingEvidence: unknownPoints > 0, unknownNames: unknownSubs.map(function (s) { return s.name; }),
        supports: dependencyBonus > 0 ? blocked.map(function (d) { return cats[d].name; }) : [],
        dependsOn: criticalUpstream.map(function (u) { return cats[u].name; }), weakest: weakest,
      };
    });
    ranked.sort(function (a, b) { return b.priority - a.priority || order.indexOf(a.categoryId) - order.indexOf(b.categoryId); });
    var top = ranked.slice(0, 3);
    for (var pass = 0; pass < 3; pass++) {
      for (var i = 0; i < top.length; i++) {
        for (var j = i + 1; j < top.length; j++) {
          var up = top[j].categoryId;
          if (cats[up].ratio < P.criticalBelowRatio && upstreamOf(top[i].categoryId)[up]) {
            var g = top.splice(j, 1)[0];
            top.splice(i, 0, g);
          }
        }
      }
    }
    var v = vars(role, industry);
    return top.map(function (g, i) {
      g.rank = i + 1;
      g.whyItMatters = fill(D.copy.CATEGORY_COPY[g.categoryId].whyItMatters, v);
      g.closingImpact = fill(D.copy.CATEGORY_COPY[g.categoryId].closingImpact, v);
      return g;
    });
  }

  function ratioOf(scored, ids) {
    var s = 0, m = 0;
    ids.forEach(function (id) { s += scored.categories[id].score; m += scored.categories[id].max; });
    return s / m;
  }

  function nextStep(scored, gaps, role, industry) {
    var types = P.gapTypes;
    var idsOf = function (t) { return order.filter(function (id) { return types[id] === t; }); };
    var skill = ratioOf(scored, idsOf("skill")), positioning = ratioOf(scored, idsOf("positioning")), execution = ratioOf(scored, idsOf("execution"));
    var total = scored.total;
    var allOk = order.every(function (id) { return scored.categories[id].ratio >= 0.6; });
    var status;
    if (total <= 45) status = "not_ready_yet";
    else if (skill >= 0.75 && (positioning < 0.55 || execution < 0.5)) status = "competitive_but_poorly_positioned";
    else if (total >= 81) status = "competitive_and_ready";
    else if (total >= 66 && allOk) status = "competitive_and_ready";
    else status = "close_but_missing_critical_gaps";
    var v = vars(role, industry);
    v.gap1 = gaps[0] ? gaps[0].name : "your top gap";
    var breakdown = { skill: [], positioning: [], execution: [] };
    order.forEach(function (id) {
      var c = scored.categories[id];
      if (c.ratio < 0.6 || c.provisional) breakdown[types[id]].push(c.name);
    });
    return {
      status: status,
      label: D.copy.NEXT_STEP_COPY[status].label,
      summary: fill(D.copy.NEXT_STEP_COPY[status].summary, v),
      nextBestAction: gaps[0] ? fill(D.copy.CATEGORY_COPY[gaps[0].categoryId].nextBestAction, v) : "",
      gapBreakdown: breakdown,
    };
  }

  function actionPlan(gaps, role, industry) {
    var v = vars(role, industry), days = [];
    var g1 = gaps[0], g2 = gaps[1];
    function push(g, s) {
      days.push({ day: days.length + 1, focus: g.categoryId, focusName: g.name, objective: fill(s.objective, v), action: fill(s.action, v), deliverable: fill(s.deliverable, v) });
    }
    var p1 = D.copy.CATEGORY_COPY[g1.categoryId].plan;
    if (g2) {
      p1.slice(0, 4).forEach(function (s) { push(g1, s); });
      D.copy.CATEGORY_COPY[g2.categoryId].plan.slice(0, 2).forEach(function (s) { push(g2, s); });
    } else {
      p1.slice(0, 6).forEach(function (s) { push(g1, s); });
    }
    var rv = Object.assign({}, v, { focus: g2 ? g1.name + " and " + g2.name : g1.name });
    days.push({ day: 7, focus: "review", focusName: "Review", objective: fill(D.copy.REVIEW_DAY.objective, rv), action: fill(D.copy.REVIEW_DAY.action, rv), deliverable: fill(D.copy.REVIEW_DAY.deliverable, rv) });
    return days;
  }

  /* Full result. role: role id. levels: { subId: level|null }. */
  function evaluate(levels, role, industry) {
    var scored = scoreAll(levels);
    var gaps = rankGaps(scored, role, industry);
    var best = order.map(function (id) { return scored.categories[id]; })
      .filter(function (c) { return c.unknownSubcriteria.length < c.subscores.length; })
      .sort(function (a, b) { return b.ratio - a.ratio; })[0];
    var v = vars(role, industry);
    var level = scored.classification;
    return {
      total: scored.total,
      provisional: scored.provisional,
      categories: order.map(function (id) { return scored.categories[id]; }),
      level: level,
      levelExplanation: fill(D.copy.LEVEL_PERSONALIZATION, { role: v.role, best: best ? best.name : "not yet clear", gap1: gaps[0].name }),
      gaps: gaps,
      plan: actionPlan(gaps, role, industry),
      next: nextStep(scored, gaps, role, industry),
      cta: { variant: level.ctaVariant, intro: fill(D.copy.CTA_INTRO, { role: v.role, gap1: gaps[0].name }), text: D.cta[level.ctaVariant], url: D.bookingUrl },
    };
  }

  return { evaluate: evaluate, scoreAll: scoreAll, roleNoun: roleNoun, toolList: toolList, fill: fill, order: order };
}
