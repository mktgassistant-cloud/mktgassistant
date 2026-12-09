// Guardrail checks applied to every piece of user-facing text.

export class GuardrailError extends Error {
  constructor(violations) {
    super(`Guardrail violations:\n- ${violations.map((v) => `${v.rule}${v.path ? ` at ${v.path}` : ''}: "${v.match}"`).join('\n- ')}`);
    this.violations = violations;
  }
}

export const BOOKING_URL = 'https://datacareerblueprint.com/';

const NEGATION = /\b(not|no|never|cannot|can't|can’t|won't|won’t|without|isn't|isn’t|doesn't|doesn’t|don't|don’t|instead of)\b[^.!?]{0,40}$/i;

const RULES = [
  { rule: 'em_dash', re: /\u2014/g, negatable: false },
  { rule: 'job_guarantee', re: /\b(guarantee[sd]?|guaranteeing|guaranteed)\b/gi, negatable: true },
  { rule: 'job_guarantee', re: /\b(will|going to)\s+(definitely\s+|certainly\s+|surely\s+)?(get|land|receive|be offered)\s+(you\s+)?(a|an|the|your)?\s*(job|offer|interview|interviews|salary|role|position)\b/gi, negatable: true },
  { rule: 'job_guarantee', re: /\b100\s?%\s+(chance|success|placement)\b/gi, negatable: false },
  { rule: 'certification_default', re: /\b(get|earn|take|pursue|complete|add)\s+(another|more|a|an|additional|the)?\s*(\w+\s)?certifications?\b/gi, negatable: true },
  { rule: 'master_every_tool', re: /\bmaster(ing)?\s+(every|all)\s+(the\s+)?(data\s+|analytics\s+)?tools?\b/gi, negatable: true },
  { rule: 'sales_language', re: /\b(buy|purchase|enroll in|sign up for|join)\s+(our|my|the|a|this)?\s*(course|program|programme|bootcamp|coaching package)\b/gi, negatable: false },
  { rule: 'sales_language', re: /\b(limited spots|act now|only \d+ spots|spots are filling)\b/gi, negatable: false },
  { rule: 'validation_claim', re: /\bscientifically\s+(validated|proven)\b/gi, negatable: true },
  { rule: 'human_impersonation', re: /\b(I am|I'm|I’m|this is)\s+Kedeisha\b/gi, negatable: false },
  { rule: 'shaming', re: /\b(hopeless|lazy|stupid|pathetic|you will never|you'll never|you’ll never)\b/gi, negatable: false },
  { rule: 'offer_probability', re: /\b\d{1,3}\s?%\s+(chance|probability|likelihood)\s+of\s+(getting|receiving|landing)\b/gi, negatable: false },
];

/** Check one string. Returns a list of violations. */
export function checkText(text, path = '') {
  const violations = [];
  if (typeof text !== 'string') return violations;
  for (const { rule, re, negatable } of RULES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (negatable) {
        const before = text.slice(Math.max(0, m.index - 60), m.index);
        if (NEGATION.test(before)) continue;
      }
      violations.push({ rule, match: m[0], path });
    }
  }
  return violations;
}

/** Recursively check every string inside a value (object, array, string). */
export function checkDeep(value, path = '') {
  if (typeof value === 'string') return checkText(value, path);
  if (Array.isArray(value)) return value.flatMap((v, i) => checkDeep(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => checkDeep(v, path ? `${path}.${k}` : k));
  }
  return [];
}

export function assertClean(value, path = '') {
  const v = checkDeep(value, path);
  if (v.length) throw new GuardrailError(v);
}

/**
 * No fabricated evidence: every scored evidence entry must cite at least one
 * real, active candidate response.
 */
export function checkEvidenceReferences(state) {
  const violations = [];
  const responses = new Map((state.responses || []).map((r) => [r.id, r]));
  for (const [subId, e] of Object.entries(state.evidence || {})) {
    if (e.level === null || e.status === 'needs_review') continue;
    if (!Array.isArray(e.sourceAnswerIds) || e.sourceAnswerIds.length === 0) {
      violations.push({ rule: 'fabricated_evidence', match: `${subId} has no source answer`, path: `evidence.${subId}` });
      continue;
    }
    for (const id of e.sourceAnswerIds) {
      const r = responses.get(id);
      if (!r) violations.push({ rule: 'fabricated_evidence', match: `${subId} cites missing answer ${id}`, path: `evidence.${subId}` });
      else if (r.status !== 'active') violations.push({ rule: 'stale_evidence', match: `${subId} cites superseded answer ${id}`, path: `evidence.${subId}` });
    }
  }
  return violations;
}

/** The CTA must point to the exact booking URL and nowhere else. */
export function checkBookingUrl(text) {
  const urls = text.match(/https?:\/\/[^\s)>\]]+/g) || [];
  return urls.length > 0 && urls.every((u) => u === BOOKING_URL);
}
