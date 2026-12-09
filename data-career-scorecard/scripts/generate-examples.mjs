// Generates examples/*.md from the fictional fixtures so examples always match
// the real scoring engine. Run: npm run examples
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECT_ROOT, loadConfig } from '../src/config.mjs';
import { buildReport, renderMarkdown } from '../src/reporting/report.mjs';
import { CANDIDATES, buildCandidate } from '../tests/fixtures/candidates.mjs';

const EXAMPLES = [
  { file: 'foundation-stage.md', key: 'foundationStage', name: 'Priya' },
  { file: 'career-changer.md', key: 'careerChanger', name: 'Marcus' },
  { file: 'strong-candidate.md', key: 'strongOverall', name: 'Dana' },
];

export function renderExamples() {
  const cfg = loadConfig();
  return EXAMPLES.map(({ file, key, name }) => {
    const def = CANDIDATES[key];
    const state = buildCandidate(def);
    const report = buildReport(state);
    const L = [];
    L.push(`# Example Assessment: ${def.title}`);
    L.push('');
    L.push(`> **FICTIONAL EXAMPLE.** "${name}" is an invented candidate created to demonstrate the Data Career Readiness Scorecard. Any resemblance to a real person is coincidental. Generated from \`tests/fixtures/candidates.mjs\` by \`npm run examples\`; do not edit by hand.`);
    L.push('');
    L.push('## Candidate snapshot');
    L.push('');
    L.push(`- Target role: ${state.targetRole.label}`);
    if (state.background) L.push(`- Background: ${state.background}`);
    if (state.industryExperience) L.push(`- Industry experience: ${state.industryExperience}`);
    if (state.targetIndustry) L.push(`- Target industry: ${state.targetIndustry}`);
    L.push('');
    L.push('## What the candidate said (summarized, one answer per section)');
    L.push('');
    for (const id of cfg.categoryOrder) {
      L.push(`- **${cfg.categoryById[id].name}:** "${def.answers[id]}"`);
    }
    L.push('');
    L.push('## Generated report');
    L.push('');
    L.push(renderMarkdown(report).replace(/^# /m, '### ').replace(/^## /gm, '#### '));
    return { file, content: `${L.join('\n').trimEnd()}\n` };
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const { file, content } of renderExamples()) {
    writeFileSync(join(PROJECT_ROOT, 'examples', file), content);
    process.stdout.write(`wrote examples/${file}\n`);
  }
}
