// Builds the single-file GoHighLevel "Custom HTML/Javascript" block for the
// Data Career Readiness Scorecard from config/, the report templates, and
// web/ghl/. Run: npm run build:ghl
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECT_ROOT, loadConfig } from '../src/config.mjs';
import * as T from '../src/reporting/templates.mjs';

const WEB = join(PROJECT_ROOT, 'web', 'ghl');
export const GHL_OUTPUT = join(WEB, 'ghl-custom-html.html');

export function ghlData() {
  const cfg = loadConfig();
  const quiz = JSON.parse(readFileSync(join(WEB, 'questions.json'), 'utf8'));
  return {
    product: cfg.scorecard.product,
    bookingUrl: cfg.scorecard.bookingUrl,
    openingMessage: cfg.scorecard.openingMessage,
    disclaimer: cfg.scorecard.disclaimer,
    cta: cfg.scorecard.cta,
    categories: cfg.scorecard.categories,
    levels: cfg.readiness.levels,
    rubric: {
      categories: cfg.rubric.categories,
      roles: cfg.rubric.roles,
      tools: cfg.rubric.tools,
      prioritization: cfg.rubric.prioritization,
    },
    copy: {
      CATEGORY_COPY: T.CATEGORY_COPY,
      NEXT_STEP_COPY: T.NEXT_STEP_COPY,
      REVIEW_DAY: T.REVIEW_DAY,
      PROVISIONAL_NOTICE: T.PROVISIONAL_NOTICE,
      LEVEL_PERSONALIZATION: T.LEVEL_PERSONALIZATION,
      CTA_INTRO: T.CTA_INTRO,
    },
    quiz: { notSureLabel: quiz.notSureLabel, roles: quiz.roles, unsureAutoLevels: quiz.unsureAutoLevels, sectionIntros: quiz.sectionIntros, questions: quiz.questions },
  };
}

export function buildGhl() {
  const template = readFileSync(join(WEB, 'template.html'), 'utf8');
  const core = readFileSync(join(WEB, 'core.js'), 'utf8').trim();
  const logo = `data:image/webp;base64,${readFileSync(join(WEB, 'logo.webp')).toString('base64')}`;
  // Escape "</" so the JSON can never close the script tag.
  const data = JSON.stringify(ghlData()).replace(/<\//g, '<\\/');
  return template
    .replace('__LOGO__', logo)
    .replace('/*__DATA__*/null', () => data)
    .replace('/*__CORE__*/', () => core);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = buildGhl();
  writeFileSync(GHL_OUTPUT, html);
  // Plain-text copy for pasting into GoHighLevel.
  writeFileSync(GHL_OUTPUT.replace(/\.html$/, '.txt'), html);
  process.stdout.write(`wrote ${GHL_OUTPUT} and .txt copy\n`);
}
