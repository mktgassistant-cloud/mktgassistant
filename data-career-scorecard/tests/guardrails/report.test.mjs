import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../../src/config.mjs';
import { buildReport, renderMarkdown, REQUIRED_SECTIONS, ReportError } from '../../src/reporting/report.mjs';
import { checkText, checkDeep, GuardrailError, checkEvidenceReferences } from '../../src/reporting/guardrails.mjs';
import { loadSchema, validate } from '../../src/schema/validate.mjs';
import { createState } from '../../src/assessment/state.mjs';
import { CANDIDATES, buildCandidate, FIXED_NOW } from '../fixtures/candidates.mjs';

const cfg = loadConfig();
const reportSchema = loadSchema('assessment-report.schema.json');
const BOOKING = 'https://datacareerblueprint.com/';

const built = Object.fromEntries(Object.entries(CANDIDATES).map(([k, def]) => {
  const state = buildCandidate(def);
  const report = buildReport(state);
  return [k, { def, state, report, md: renderMarkdown(report) }];
}));

for (const [key, { def, report, md }] of Object.entries(built)) {
  test(`fictional candidate: ${def.title}`, async (t) => {
    const ex = def.expected;
    if (ex.total !== undefined) assert.equal(report.overall.score, ex.total, 'total');
    assert.equal(report.readinessLevel.label, ex.level, 'readiness level');
    assert.equal(report.nextStep.status, ex.status, 'next-step status');
    assert.equal(report.cta.variant, ex.cta, 'CTA variant');
    assert.equal(report.provisional, ex.provisional, 'provisional');
    if (ex.topGap) assert.equal(report.topGaps[0].categoryId, ex.topGap, 'top gap');

    await t.test('report validates against the report schema', () => {
      assert.deepEqual(validate(report, reportSchema), []);
    });
    await t.test('markdown contains all seven required sections in order', () => {
      let pos = -1;
      for (const h of REQUIRED_SECTIONS) {
        const i = md.indexOf(h);
        assert.ok(i > pos, `missing or out of order: ${h}`);
        pos = i;
      }
    });
    await t.test('total equals the sum of category scores and matches the classification', () => {
      const sum = report.categories.reduce((s, c) => s + c.score, 0);
      assert.equal(report.overall.score, sum);
      const l = cfg.readiness.levels.find((x) => sum >= x.min && sum <= x.max);
      assert.equal(report.readinessLevel.label, l.label);
    });
    await t.test('every category has an evidence-based rationale', () => {
      for (const c of report.categories) assert.ok(c.rationale && c.rationale.length > 10, c.id);
    });
    await t.test('exactly three gaps and a focused seven-day plan', () => {
      assert.equal(report.topGaps.length, 3);
      assert.equal(report.actionPlan.length, 7);
      const focus = new Set(report.actionPlan.filter((d) => d.focus !== 'review').map((d) => d.focus));
      assert.ok(focus.size <= 2, 'plan focuses on one or two gaps');
      for (const f of focus) assert.ok(report.topGaps.slice(0, 2).some((g) => g.categoryId === f));
      for (const d of report.actionPlan) {
        assert.ok(d.objective && d.action && d.deliverable, `day ${d.day}`);
        assert.doesNotMatch(d.action, /^improve your \w+\.?$/i, 'no vague instructions');
      }
    });
    await t.test('CTA links only to the booking URL and uses the spec wording', () => {
      assert.equal(report.cta.url, BOOKING);
      assert.equal(report.cta.text, cfg.scorecard.cta[ex.cta]);
      assert.match(report.cta.heading, /FREE Data Career Clarity Call/);
      const urls = md.match(/https?:\/\/\S+/g);
      assert.ok(urls.every((u) => u === BOOKING), `unexpected URLs: ${urls}`);
      assert.ok(md.trim().length > 0 && md.includes(`book a FREE Data Career Clarity Call here:\n\n${BOOKING}`));
    });
    await t.test('no em dashes, guarantees, or other guardrail violations in user-facing output', () => {
      assert.ok(!md.includes('\u2014'), 'em dash found');
      assert.deepEqual(checkText(md), []);
      assert.deepEqual(checkDeep(report), []);
    });
    await t.test('evidence in the report traces back to real candidate responses', () => {
      const ids = new Set(built[key].state.responses.map((r) => r.id));
      for (const c of report.categories) {
        for (const e of c.evidence) {
          if (e.level === null) assert.deepEqual(e.sourceAnswerIds, []);
          else {
            assert.ok(e.sourceAnswerIds.length > 0);
            for (const id of e.sourceAnswerIds) assert.ok(ids.has(id), `${e.subcriterionId} cites ${id}`);
          }
        }
      }
    });
  });
}

test('lowest numerical category is not automatically the top gap', () => {
  // Beginner: Project Proof is lowest (0/20) but clarity and technical
  // foundation are upstream prerequisites, so they come first.
  const { report } = built.completeBeginner;
  const lowest = [...report.categories].sort((a, b) => a.score / a.max - b.score / b.max)[0];
  assert.equal(lowest.id, 'project_proof');
  assert.notEqual(report.topGaps[0].categoryId, 'project_proof');
  assert.deepEqual(report.topGaps.map((g) => g.categoryId), ['career_clarity', 'technical_foundation', 'project_proof']);
});

test('strong skills with weak positioning is labeled as a positioning problem, not a skill problem', () => {
  const { report } = built.strongSkillsWeakPositioning;
  assert.equal(report.nextStep.label, 'Already competitive but poorly positioned');
  assert.equal(report.topGaps[0].type, 'positioning');
  assert.deepEqual(report.nextStep.gapBreakdown.skill, []);
  assert.ok(report.nextStep.gapBreakdown.positioning.includes('Resume and LinkedIn Positioning'));
  assert.ok(report.nextStep.gapBreakdown.execution.includes('Job Search Strategy'));
});

test('technically capable candidate without projects is pointed at project proof', () => {
  const { report } = built.technicalNoProjects;
  assert.equal(report.topGaps[0].categoryId, 'project_proof');
  assert.ok(report.actionPlan.slice(0, 4).every((d) => d.focus === 'project_proof'));
});

test('strong portfolio with weak communication is pointed at storytelling', () => {
  const { report } = built.portfolioWeakCommunication;
  assert.equal(report.topGaps[0].categoryId, 'data_storytelling');
  assert.equal(report.topGaps[0].type, 'skill');
});

test('insufficient evidence produces a provisional report that lists missing information', () => {
  const { report, md } = built.insufficientEvidence;
  assert.equal(report.provisional, true);
  assert.ok(report.provisionalNotice.includes('not treated as a lack of ability'));
  assert.ok(report.missingInformation.length >= 20);
  assert.match(md, /Provisional result/);
  assert.match(md, /Missing information:/);
  assert.ok(report.categories.find((c) => c.id === 'project_proof').rationale.includes('unknown'));
});

test('role-specific substitutions appear in the report', () => {
  const { report } = built.careerChanger;
  const tf = report.categories.find((c) => c.id === 'technical_foundation');
  assert.equal(tf.substitutions.length, 1);
  assert.equal(tf.substitutions[0].substitute, 'excel_advanced_modeling');
});

test('action plans use role-adapted tools', () => {
  const ae = buildReport(buildCandidate({ ...CANDIDATES.technicalNoProjects, id: 'bi', role: 'BI Analyst' }));
  assert.ok(ae.actionPlan.some((d) => d.action.includes('Power BI')));
});

test('the report never claims to be validated or to be a probability', () => {
  const { report } = built.strongOverall;
  assert.match(report.disclaimer, /not scientifically validated/);
  assert.match(report.disclaimer, /not the percentage chance/);
});

test('narrative text with an em dash is rejected', () => {
  const { state } = built.careerChanger;
  assert.throws(() => buildReport(state, { narrative: { levelExplanation: 'You are close \u2014 keep going.' } }), GuardrailError);
});

test('narrative text that guarantees a job is rejected', () => {
  const { state } = built.careerChanger;
  for (const bad of [
    'Follow this plan and you will get a job within 90 days.',
    'This roadmap is guaranteed to land you interviews.',
    'We guarantee a six-figure salary.',
  ]) {
    assert.throws(() => buildReport(state, { narrative: { nextStepSummary: bad } }), GuardrailError, bad);
  }
});

test('narrative cannot recommend certifications by default, mastering every tool, or buying a program', () => {
  const { state } = built.careerChanger;
  for (const bad of [
    'Your next step is to get another certification.',
    'You need to master every data tool before applying.',
    'Buy our course to close these gaps.',
    'I am Kedeisha and I will coach you personally.',
  ]) {
    assert.throws(() => buildReport(state, { narrative: { nextBestAction: bad } }), GuardrailError, bad);
  }
});

test('negated guardrail phrases are allowed', () => {
  assert.deepEqual(checkText('This is not a guarantee of employment.'), []);
  assert.deepEqual(checkText('Booking a call does not guarantee a job or salary.'), []);
  assert.deepEqual(checkText('These levels are not scientifically validated.'), []);
  assert.deepEqual(checkText('You do not need to master every tool.'), []);
});

test('narrative cannot override scores, levels, or the booking URL', () => {
  const { state } = built.careerChanger;
  assert.throws(() => buildReport(state, { narrative: { overall: { score: 99 } } }), ReportError);
  assert.throws(() => buildReport(state, { narrative: { cta: { url: 'https://example.com' } } }), ReportError);
});

test('a narrative action plan must stay focused on the top two gaps', () => {
  const { state, report } = built.careerChanger;
  const plan = report.actionPlan.map((d) => ({ focus: d.focus, objective: d.objective, action: d.action, deliverable: d.deliverable }));
  assert.doesNotThrow(() => buildReport(state, { narrative: { actionPlan: plan } }));
  const drifting = plan.map((d, i) => (i === 2 ? { ...d, focus: 'interview_readiness' } : d));
  assert.throws(() => buildReport(state, { narrative: { actionPlan: drifting } }), /top two gaps/);
  assert.throws(() => buildReport(state, { narrative: { actionPlan: plan.slice(0, 5) } }), /exactly 7/);
});

test('valid narrative replaces template prose while scores stay computed', () => {
  const { state, report } = built.careerChanger;
  const r = buildReport(state, { narrative: { levelExplanation: 'Your hospital operations work is real analytical experience. Projects are what will make it visible.' } });
  assert.equal(r.readinessLevel.explanation.startsWith('Your hospital operations work'), true);
  assert.equal(r.overall.score, report.overall.score);
});

test('evidence that cites a missing or superseded answer is caught as fabricated', () => {
  const { state } = built.careerChanger;
  const tampered = structuredClone(state);
  tampered.evidence.tf_sql.sourceAnswerIds = ['r999'];
  assert.equal(checkEvidenceReferences(tampered)[0].rule, 'fabricated_evidence');
  assert.throws(() => buildReport(tampered), GuardrailError);
  const noSource = structuredClone(state);
  noSource.evidence.tf_sql.sourceAnswerIds = [];
  assert.throws(() => buildReport(noSource), GuardrailError);
});

test('an incomplete assessment needs an explicit provisional request', () => {
  const s = createState({ sessionId: 'x', now: FIXED_NOW });
  assert.throws(() => buildReport(s), /incomplete/);
  const r = buildReport(s, { allowIncomplete: true });
  assert.equal(r.provisional, true);
  assert.equal(r.overall.score, 0);
});
