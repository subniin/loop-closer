import { describe, expect, test } from 'vitest';
import { allowedRange, recentCount, validateChanges } from '../../src/domain/ranges';
import { DEFAULT_SIGNAL_CONFIG as CFG } from '../../src/domain/types';
import { caliper, ncr, NOW, toolWearLinks } from '../fixtures';

const { snap, toolWear, wrongOffset } = caliper();
const links = toolWearLinks(toolWear);
const row = snap.risks.find((r) => r.lineageId === toolWear)!;

describe('allowedRange', () => {
  test('raises minimums when evidence contradicts ratings', () => {
    expect(allowedRange(row, links, NOW, CFG)).toEqual({ o: [5, 10], d: [5, 10] });
  });
  test('full range without evidence', () => {
    expect(allowedRange(row, [], NOW, CFG)).toEqual({ o: [1, 10], d: [1, 10] });
  });
  test('links outside the window do not count', () => {
    expect(recentCount([ncr('2026-08-01', toolWear), ncr('2026-08-02', toolWear)], toolWear, NOW, CFG)).toBe(0);
  });
});

describe('validateChanges', () => {
  test('agent value below evidence minimum is rejected', () => {
    expect(validateChanges([{ kind: 'rate', riskLineageId: toolWear, o: 4, rationale: '' }], snap, links, NOW, CFG, true))
      .toEqual([`Proposed O 4 is below the evidence-based minimum 5 for ${toolWear}`]);
  });
  test('ratings must be integers 1-10', () => {
    expect(validateChanges([{ kind: 'rate', riskLineageId: toolWear, o: 11, rationale: '' }], snap, links, NOW, CFG, false)).toEqual(['O must be an integer 1-10']);
    expect(validateChanges([{ kind: 'rate', riskLineageId: toolWear, o: 4.5, rationale: '' }], snap, links, NOW, CFG, false)).toEqual(['O must be an integer 1-10']);
    expect(validateChanges([{ kind: 'addCause', fmLineageId: 'x', text: 't', o: 0, d: 3, prevention: '', detection: '', rationale: '' }], snap, links, NOW, CFG, false)).toEqual(['O must be an integer 1-10']);
  });
  test('human edit below range is allowed when range not enforced', () => {
    expect(validateChanges([{ kind: 'rate', riskLineageId: toolWear, o: 4, rationale: '' }], snap, links, NOW, CFG, false)).toEqual([]);
  });
  test('rows without evidence accept any valid rating', () => {
    expect(validateChanges([{ kind: 'rate', riskLineageId: wrongOffset, o: 1, d: 1, rationale: '' }], snap, links, NOW, CFG, true)).toEqual([]);
  });
});
