// Apply a list of structured input operations to a state object.
import { loadSchema, validate } from '../schema/validate.mjs';
import { ScoringError } from '../scoring/score.mjs';
import {
  setTargetRole, setProfile, recordAnswer, recordEvidence, changeAnswer, setRationale,
} from './state.mjs';

export function applyOperations(state, ops, opts) {
  const errors = validate(ops, loadSchema('assessment-operations.schema.json'));
  if (errors.length) throw new ScoringError(`Invalid operations:\n- ${errors.join('\n- ')}`);
  let s = state;
  for (const op of ops) {
    switch (op.op) {
      case 'set_role': s = setTargetRole(s, op.role, opts); break;
      case 'set_profile': {
        const { op: _o, ...fields } = op;
        s = setProfile(s, fields, opts);
        break;
      }
      case 'answer': s = recordAnswer(s, op, opts); break;
      case 'evidence': {
        const { op: _o, ...e } = op;
        s = recordEvidence(s, e, opts);
        break;
      }
      case 'change_answer': s = changeAnswer(s, op.responseId, op.text, { evidenceUpdates: op.evidence || [], id: op.id }, opts); break;
      case 'rationale': s = setRationale(s, op.categoryId, op.text, opts); break;
      default: throw new ScoringError(`Unknown operation ${op.op}.`);
    }
  }
  return s;
}
