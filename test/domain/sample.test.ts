import { expect, test } from 'vitest';
import { importFmeaCsv } from '../../src/domain/csv';
import { EXAMPLE_AP_RULES } from '../../src/domain/ap';
import { SAMPLE_PFMEA_CSV } from '../../src/demo/sample';
import { seqIds } from '../fixtures';

test('bundled example PFMEA imports cleanly', () => {
  const r = importFmeaCsv(SAMPLE_PFMEA_CSV, 'x', EXAMPLE_AP_RULES, seqIds());
  expect(r.warnings).toEqual([]);
  expect(r.type).toBe('P');
  expect(r.snapshot.risks).toHaveLength(20);
});
