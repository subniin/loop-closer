import { describe, expect, test } from 'vitest';
import { applyProposal, cloneSnapshot } from '../../src/domain/snapshot';
import { EXAMPLE_AP_RULES } from '../../src/domain/ap';
import { caliper, seqIds } from '../fixtures';

const { snap: base, toolWear } = caliper();

describe('cloneSnapshot', () => {
  test('new ids, same lineage, references remapped', () => {
    const c = cloneSnapshot(base, seqIds('n'));
    expect(c.risks[0].id).not.toBe(base.risks[0].id);
    expect(c.risks[0].lineageId).toBe(base.risks[0].lineageId);
    expect(c.failures.map((f) => f.id)).toContain(c.risks[0].fmId);
    expect(c.nodes.map((n) => n.id)).toContain(c.nodes[1].parentId);
    expect(c.links.every((l) => c.failures.some((f) => f.id === l.fromId))).toBe(true);
  });
});

describe('applyProposal', () => {
  test('rate and addControl update row and recompute AP without mutating input', () => {
    const after = applyProposal(base, [
      { kind: 'rate', riskLineageId: toolWear, o: 6, d: 5, rationale: 'r' },
      { kind: 'addControl', riskLineageId: toolWear, control: 'prevention', text: 'Tool life counter', rationale: 'r' },
    ], EXAMPLE_AP_RULES, seqIds('x'));
    const row = after.risks.find((r) => r.lineageId === toolWear)!;
    expect(row).toMatchObject({ o: 6, d: 5, prevention: 'Tool change per shift; Tool life counter', ap: 'H' });
    expect(base.risks.find((r) => r.lineageId === toolWear)!.o).toBe(3);
  });
  test('addCause creates FC, link and risk row under the FM', () => {
    const fm = base.failures.find((f) => f.role === 'FM')!;
    const after = applyProposal(base, [{ kind: 'addCause', fmLineageId: fm.lineageId, text: 'Coolant low', o: 4, d: 5, prevention: 'Level sensor', detection: 'Audit', rationale: '' }], EXAMPLE_AP_RULES, seqIds('x'));
    const fc = after.failures.find((f) => f.text === 'Coolant low')!;
    expect(fc).toMatchObject({ role: 'FC', functionId: fm.functionId });
    expect(after.links.some((l) => l.fromId === fc.id && l.toId === fm.id)).toBe(true);
    expect(after.risks.find((r) => r.fcId === fc.id)).toMatchObject({ s: 8, o: 4, d: 5, ap: 'M' });
  });
  test('unknown lineage ids throw', () => {
    expect(() => applyProposal(base, [{ kind: 'rate', riskLineageId: 'nope', o: 5, rationale: '' }], EXAMPLE_AP_RULES, seqIds())).toThrow('Unknown risk lineage nope');
    expect(() => applyProposal(base, [{ kind: 'addCause', fmLineageId: 'nope', text: 't', o: 1, d: 1, prevention: '', detection: '', rationale: '' }], EXAMPLE_AP_RULES, seqIds())).toThrow('Unknown FM lineage nope');
  });
});
