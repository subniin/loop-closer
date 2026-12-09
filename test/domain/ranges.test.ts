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
    expect(validateChanges([{ kind: 'addCause', fmLineageId: snap.failures.find((f) => f.role === 'FM')!.lineageId, text: 't', o: 0, d: 3, prevention: '', detection: '', rationale: '' }], snap, links, NOW, CFG, false)).toEqual(['O must be an integer 1-10']);
  });
  test('human edit below range is allowed when range not enforced', () => {
    expect(validateChanges([{ kind: 'rate', riskLineageId: toolWear, o: 4, rationale: '' }], snap, links, NOW, CFG, false)).toEqual([]);
  });
  test('addControl must target a known row with prevention/detection and text', () => {
    expect(validateChanges([{ kind: 'addControl', riskLineageId: toolWear, control: 'o' as 'prevention', text: 'x', rationale: '' }], snap, links, NOW, CFG, false)).toEqual(['control must be "prevention" or "detection"']);
    expect(validateChanges([{ kind: 'addControl', riskLineageId: toolWear, control: 'detection', text: ' ', rationale: '' }], snap, links, NOW, CFG, false)).toEqual(['text is required']);
    expect(validateChanges([{ kind: 'addControl', riskLineageId: 'nope', control: 'detection', text: 'x', rationale: '' }], snap, links, NOW, CFG, false)).toEqual(['Unknown risk lineage nope']);
  });
  test('addCause needs a known failure mode, text and both ratings', () => {
    const fm = snap.failures.find((f) => f.role === 'FM')!.lineageId;
    expect(validateChanges([{ kind: 'addCause', fmLineageId: fm, text: 'x', d: 3, prevention: '', detection: '', rationale: '' } as never], snap, links, NOW, CFG, false)).toEqual(['O must be an integer 1-10']);
    expect(validateChanges([{ kind: 'addCause', fmLineageId: 'nope', text: 'x', o: 3, d: 3, prevention: '', detection: '', rationale: '' }], snap, links, NOW, CFG, false)).toEqual(['Unknown FM lineage nope']);
  });
  test('agent may not lower a rating; engineers may', () => {
    expect(validateChanges([{ kind: 'rate', riskLineageId: wrongOffset, o: 1, rationale: '' }], snap, links, NOW, CFG, true)).toEqual([`Proposed O 1 lowers the current rating 2 for ${wrongOffset}; only an engineer can lower ratings`]);
    expect(validateChanges([{ kind: 'rate', riskLineageId: wrongOffset, o: 1, rationale: '' }], snap, links, NOW, CFG, false)).toEqual([]);
  });
  test('rows without evidence accept any valid rating', () => {
    expect(validateChanges([{ kind: 'rate', riskLineageId: wrongOffset, o: 3, d: 9, rationale: '' }], snap, links, NOW, CFG, true)).toEqual([]);
  });
});
