import { loadConfig } from '../src/config.mjs';

/** Evidence map with every subcriterion at the same level. */
export function uniformEvidence(level) {
  const cfg = loadConfig();
  const ev = {};
  for (const id of Object.keys(cfg.subcriterionById)) ev[id] = { level, status: level === null ? 'unknown' : 'assessed' };
  return ev;
}
