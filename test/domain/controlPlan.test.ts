import { describe, expect, test } from 'vitest';
import { deriveControlPlan } from '../../src/domain/controlPlan';
import { diffRows, diffSnapshots } from '../../src/domain/diff';
import { applyProposal } from '../../src/domain/snapshot';
import { EXAMPLE_AP_RULES } from '../../src/domain/ap';
import { caliper, seqIds } from '../fixtures';

const { snap, toolWear } = caliper();

describe('deriveControlPlan', () => {
  const cp1 = deriveControlPlan(snap, seqIds('c'));
  test('one row per controlled risk, under the process step', () => {
    expect(cp1).toHaveLength(2);
    expect(cp1[0]).toMatchObject({ controlMethod: 'Tool change per shift / Visual check per shift', specialChar: 'SC', characteristic: 'Bore dia 12.00±0.02', charType: 'product', evalMethod: 'Visual check per shift', userEdited: [] });
    expect(snap.nodes.find((n) => n.id === cp1[0].stepNodeId)!.label).toBe('Op30 Bore');
  });
  test('keeps lineage and user-edited fields on re-derive; diff shows only derived changes', () => {
    const edited = { ...snap, cp: [{ ...cp1[0], frequency: 'Every 50 pcs', userEdited: ['frequency'] }, cp1[1]] };
    const changed = applyProposal(edited, [{ kind: 'addControl', riskLineageId: toolWear, control: 'detection', text: 'First-piece CMM', rationale: '' }], EXAMPLE_AP_RULES, seqIds('x'));
    const cp2 = deriveControlPlan(changed, seqIds('d'));
    expect(cp2[0]).toMatchObject({ lineageId: cp1[0].lineageId, frequency: 'Every 50 pcs', evalMethod: 'Visual check per shift; First-piece CMM' });
    const d = diffSnapshots(edited, { ...changed, cp: cp2 });
    expect(d.cp.changed[0].after).toEqual({ evalMethod: 'Visual check per shift; First-piece CMM', controlMethod: 'Tool change per shift / Visual check per shift; First-piece CMM' });
    expect(d.risks.changed[0].after).toMatchObject({ detection: 'Visual check per shift; First-piece CMM' });
  });
  test('drops rows whose risk is gone and skips uncontrolled risks', () => {
    const noControls = { ...snap, risks: snap.risks.map((r) => ({ ...r, prevention: '', detection: '', specialChar: null })), cp: cp1 };
    expect(deriveControlPlan(noControls, seqIds('e'))).toEqual([]);
  });
});

describe('diffRows', () => {
  test('added, removed, changed by lineage', () => {
    expect(diffRows([{ lineageId: 'a', v: 1 }], [{ lineageId: 'b', v: 1 }], ['v'])).toMatchObject({ added: [{ lineageId: 'b' }], removed: [{ lineageId: 'a' }], changed: [] });
    expect(diffRows([{ lineageId: 'a', v: 1, w: 1 }], [{ lineageId: 'a', v: 2, w: 1 }], ['v', 'w']).changed).toEqual([{ lineageId: 'a', before: { v: 1 }, after: { v: 2 } }]);
  });
});
