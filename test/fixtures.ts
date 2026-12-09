// Shared test fixtures: the caliper PFMEA used across domain and service tests.
import type { IdGen } from '../src/domain/types';

export const HEADER_P = 'Process Step,Work Element,Function,Failure Effect,S,Failure Mode,Failure Cause,Prevention Control,O,Detection Control,D,Special Characteristic';

export const CALIPER_CSV = HEADER_P + '\n'
  + 'Op30 Bore,Spindle (Machine),Bore dia 12.00±0.02,Brake drag,8,Bore oversize,Tool wear,Tool change per shift,3,Visual check per shift,3,SC\n'
  + 'Op30 Bore,Spindle (Machine),Bore dia 12.00±0.02,Brake drag,8,Bore oversize,Wrong offset,Setup sheet,2,First-piece check,4,\n'
  + 'Op40 Deburr,Operator (Man),Remove burr,Noise,5,Burr left,Skipped step,Checklist,x,Visual,6,\n';

export function seqIds(prefix = 'id'): IdGen {
  let n = 0;
  return () => `${prefix}${++n}`;
}
