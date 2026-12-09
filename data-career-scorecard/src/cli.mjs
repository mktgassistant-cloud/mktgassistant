#!/usr/bin/env node
// Command line entry point used by the Claude Code skill.
// State files hold candidate answers. They live in .sessions/ (git-ignored)
// and should be deleted at the end of a session unless the candidate consents
// to keeping them.
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadConfig, PROJECT_ROOT } from './config.mjs';
import { createState, nextQuestions, computeState } from './assessment/state.mjs';
import { applyOperations } from './assessment/operations.mjs';
import { scoreAll } from './scoring/score.mjs';
import { buildReport, renderMarkdown } from './reporting/report.mjs';
import { loadSchema, validate } from './schema/validate.mjs';

const SESSIONS = join(PROJECT_ROOT, '.sessions');
const args = process.argv.slice(2);
const cmd = args[0];
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1] ?? true;
};
const readJson = (p) => JSON.parse(readFileSync(resolve(p), 'utf8'));
const out = (v) => process.stdout.write(`${typeof v === 'string' ? v : JSON.stringify(v, null, 2)}\n`);

function loadState(p) {
  const state = readJson(p);
  const errors = validate(state, loadSchema('assessment-state.schema.json'));
  if (errors.length) throw new Error(`State file is invalid:\n- ${errors.join('\n- ')}`);
  return computeState(state);
}

function saveState(p, state) {
  writeFileSync(resolve(p), `${JSON.stringify(state, null, 2)}\n`);
}

const HELP = `Data Career Readiness Scorecard CLI

  node src/cli.mjs opening                     Print the exact opening message
  node src/cli.mjs new [--consent]             Create a session state file in .sessions/
  node src/cli.mjs apply <state> <ops.json|->  Apply input operations (see schemas/assessment-operations.schema.json)
  node src/cli.mjs next <state>                Show the current category and questions still needed
  node src/cli.mjs score <state>               Show computed category scores and total
  node src/cli.mjs report <state> [--format md|json] [--narrative file.json] [--allow-incomplete]
  node src/cli.mjs delete <state>              Delete a session state file
  node src/cli.mjs validate-config             Validate the config directory
`;

try {
  switch (cmd) {
    case 'opening':
      out(loadConfig().scorecard.openingMessage);
      break;
    case 'new': {
      mkdirSync(SESSIONS, { recursive: true });
      const state = createState({ consentToStore: Boolean(flag('consent')) });
      const p = join(SESSIONS, `${state.sessionId}.json`);
      saveState(p, state);
      out({ stateFile: p, sessionId: state.sessionId });
      break;
    }
    case 'apply': {
      const [p, opsPath] = [args[1], args[2]];
      const ops = opsPath === '-' || !opsPath ? JSON.parse(readFileSync(0, 'utf8')) : readJson(opsPath);
      const state = applyOperations(loadState(p), Array.isArray(ops) ? ops : [ops]);
      saveState(p, state);
      out({ ok: true, overallScore: state.overallScore, currentCategory: state.currentCategory, completion: state.completion.status, provisional: state.provisional });
      break;
    }
    case 'next':
      out(nextQuestions(loadState(args[1])));
      break;
    case 'score': {
      const state = loadState(args[1]);
      const s = scoreAll(state.evidence);
      out({
        total: s.total,
        classification: s.classification.label,
        provisional: s.provisional,
        categories: Object.fromEntries(Object.entries(s.categories).map(([k, c]) => [k, { score: c.score, max: c.max, raw: c.raw, unknown: c.unknownSubcriteria }])),
      });
      break;
    }
    case 'report': {
      const state = loadState(args[1]);
      const narrativePath = flag('narrative');
      const narrative = typeof narrativePath === 'string' ? readJson(narrativePath) : {};
      const report = buildReport(state, { narrative, allowIncomplete: Boolean(flag('allow-incomplete')) });
      const errors = validate(report, loadSchema('assessment-report.schema.json'));
      if (errors.length) throw new Error(`Report failed schema validation:\n- ${errors.join('\n- ')}`);
      out(flag('format') === 'json' ? report : renderMarkdown(report));
      break;
    }
    case 'delete': {
      if (existsSync(args[1])) rmSync(args[1]);
      out({ deleted: args[1] });
      break;
    }
    case 'validate-config':
      loadConfig({ fresh: true });
      out('Config is valid: 7 categories totaling 100, rubric subcriteria match category maximums, readiness levels cover 0 to 100.');
      break;
    default:
      out(HELP);
      if (cmd && cmd !== 'help') process.exitCode = 1;
  }
} catch (err) {
  process.stderr.write(`Error: ${err.message}\n`);
  process.exitCode = 1;
}
