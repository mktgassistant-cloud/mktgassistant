import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig, PROJECT_ROOT } from '../../src/config.mjs';
import { createState, recordAnswer, recordEvidence, setTargetRole, setProfile, nextQuestions } from '../../src/assessment/state.mjs';
import { applyOperations } from '../../src/assessment/operations.mjs';
import { FIXED_NOW } from '../fixtures/candidates.mjs';

const opts = { now: FIXED_NOW };
const cfg = loadConfig();

test('opening message matches the specification exactly', () => {
  const expected = 'Let’s find out how ready you are to land a data role.\n\n'
    + 'I’m going to score you across 7 areas:\n'
    + 'career clarity, technical skills, projects, storytelling, resume/LinkedIn, interviews, and job search strategy.\n\n'
    + 'First question:\n\n'
    + 'What role are you trying to land right now?\n'
    + 'Examples: Data Analyst, Business Analyst, BI Analyst, Analytics Engineer, Data Scientist, or ‘I’m not sure yet.’';
  assert.equal(cfg.scorecard.openingMessage, expected);
});

test('assessment proceeds one section at a time, starting with Career Clarity', () => {
  const s = createState({ sessionId: 'flow', now: FIXED_NOW });
  const n = nextQuestions(s);
  assert.equal(n.categoryId, 'career_clarity');
  assert.ok(n.questions.length > 0);
  assert.ok(n.questions.every((q) => q.id.startsWith('cc_')), 'only the current section is presented');
});

test('questions already answered or covered by known profile fields are not asked again', () => {
  let s = createState({ sessionId: 'flow', now: FIXED_NOW });
  s = setTargetRole(s, 'Data Analyst', opts);
  s = setProfile(s, { background: 'Teacher for 8 years', targetIndustry: 'education technology' }, opts);
  s = recordAnswer(s, { categoryId: 'career_clarity', questionId: 'cc_3', text: 'Pulling data, building reports, answering business questions.' }, opts);
  const ids = nextQuestions(s).questions.map((q) => q.id);
  assert.deepEqual(ids, [], `expected no remaining Career Clarity questions, got ${ids}`);
  // Subcriteria still need evidence, which Claude records from the answers already given.
  assert.equal(nextQuestions(s).pendingSubcriteria.length, 4);
});

test('the category advances once every subcriterion has evidence (including explicit unknowns)', () => {
  let s = createState({ sessionId: 'flow', now: FIXED_NOW });
  s = recordAnswer(s, { categoryId: 'career_clarity', text: 'Data analyst in healthcare; I was a nurse.' }, opts);
  for (const [id, level] of [['cc_target_role', 3], ['cc_role_responsibilities', 2], ['cc_industry_targeting', 3]]) {
    s = recordEvidence(s, { subcriterionId: id, level, note: 'From answer', sourceAnswerIds: ['r1'] }, opts);
  }
  assert.equal(s.currentCategory, 'career_clarity');
  s = recordEvidence(s, { subcriterionId: 'cc_background_alignment', level: null, note: 'Asked twice; candidate could not yet connect nursing to analytics' }, opts);
  assert.equal(s.currentCategory, 'technical_foundation');
  assert.equal(s.completion.assessedCategories.length, 1);
  assert.equal(s.provisional, true);
});

test('technical questions adapt to the target role', () => {
  let s = createState({ sessionId: 'flow', now: FIXED_NOW });
  s = setTargetRole(s, 'BI Analyst', opts);
  s = recordAnswer(s, { categoryId: 'career_clarity', text: 'x' }, opts);
  for (const sub of cfg.rubric.categories.career_clarity) {
    s = recordEvidence(s, { subcriterionId: sub.id, level: 2, note: 'From answer', sourceAnswerIds: ['r1'] }, opts);
  }
  const q = nextQuestions(s).questions.find((x) => x.id === 'tf_7');
  assert.equal(q.text, 'Have you used DAX, Power Query or Python in a practical task?');
  let a = setTargetRole(s, 'Analytics Engineer', opts);
  assert.equal(nextQuestions(a).categoryId, 'career_clarity', 'role change sends the flow back to review role-dependent items');
});

test('operations are validated and applied in order', () => {
  const s = applyOperations(createState({ sessionId: 'ops', now: FIXED_NOW }), [
    { op: 'set_role', role: 'Data Analyst' },
    { op: 'set_profile', background: 'Accountant' },
    { op: 'answer', id: 'a1', categoryId: 'career_clarity', questionId: 'cc_1', text: 'Data analyst.' },
    { op: 'evidence', subcriterionId: 'cc_target_role', level: 3, note: 'Named a specific role', sourceAnswerIds: ['a1'] },
    { op: 'rationale', categoryId: 'career_clarity', text: 'Clear target role.' },
  ], opts);
  assert.equal(s.targetRole.id, 'data_analyst');
  assert.equal(s.evidence.cc_target_role.level, 3);
  assert.equal(s.rationales.career_clarity, 'Clear target role.');
  assert.throws(() => applyOperations(s, [{ op: 'evidence', subcriterionId: 'tf_sql', level: 9, note: 'x' }]), /Invalid operations/);
  assert.throws(() => applyOperations(s, [{ op: 'delete_everything' }]), /Invalid operations/);
});

test('CLI runs an end-to-end session and produces a report', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dcs-'));
  const cli = join(PROJECT_ROOT, 'src', 'cli.mjs');
  const run = (...a) => execFileSync(process.execPath, [cli, ...a], { encoding: 'utf8' });
  try {
    const statePath = join(dir, 'state.json');
    writeFileSync(statePath, JSON.stringify(createState({ sessionId: 'cli', now: FIXED_NOW })));
    const ops = [{ op: 'set_role', role: 'Data Analyst' }];
    let n = 0;
    for (const catId of cfg.categoryOrder) {
      n += 1;
      ops.push({ op: 'answer', id: `a${n}`, categoryId: catId, text: `Fictional answer ${n}` });
      for (const sub of cfg.rubric.categories[catId]) {
        const e = { op: 'evidence', subcriterionId: sub.id, level: 2, note: 'Guided practice', sourceAnswerIds: [`a${n}`] };
        if (sub.roleTools) e.tool = 'python';
        ops.push(e);
      }
    }
    const opsPath = join(dir, 'ops.json');
    writeFileSync(opsPath, JSON.stringify(ops));
    const applied = JSON.parse(run('apply', statePath, opsPath));
    assert.equal(applied.completion, 'complete');
    assert.equal(applied.overallScore, 51);
    assert.equal(JSON.parse(run('next', statePath)).complete, true);
    assert.equal(JSON.parse(run('score', statePath)).total, 51);
    const md = run('report', statePath);
    assert.match(md, /\*\*51\/100\*\*/);
    assert.match(md, /https:\/\/datacareerblueprint\.com\//);
    const json = JSON.parse(run('report', statePath, '--format', 'json'));
    assert.equal(json.readinessLevel.label, 'Building Proof');
    assert.match(run('opening'), /^Let’s find out how ready you are to land a data role\./);
    assert.match(run('validate-config'), /Config is valid/);
    // Saved state is still valid JSON with the full history.
    const saved = JSON.parse(readFileSync(statePath, 'utf8'));
    assert.ok(saved.history.length > 30);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI refuses an incomplete report unless asked for a provisional one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dcs-'));
  const cli = join(PROJECT_ROOT, 'src', 'cli.mjs');
  try {
    const statePath = join(dir, 'state.json');
    writeFileSync(statePath, JSON.stringify(createState({ sessionId: 'cli2', now: FIXED_NOW })));
    assert.throws(() => execFileSync(process.execPath, [cli, 'report', statePath], { encoding: 'utf8', stdio: 'pipe' }), /incomplete/);
    const md = execFileSync(process.execPath, [cli, 'report', statePath, '--allow-incomplete'], { encoding: 'utf8' });
    assert.match(md, /Provisional result/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
