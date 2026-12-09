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

import { readFileSync } from 'node:fs';
test('demo DFMEA CSV imports cleanly as DFMEA', () => {
  const r = importFmeaCsv(readFileSync('demo/caliper-dfmea.csv', 'utf8'), 'Caliper assembly', EXAMPLE_AP_RULES, seqIds());
  expect(r).toMatchObject({ type: 'D', warnings: [] });
  expect(r.snapshot.risks).toHaveLength(8);
});
test('bundled sample equals demo/caliper-pfmea.csv', () => {
  expect(SAMPLE_PFMEA_CSV).toBe(readFileSync('demo/caliper-pfmea.csv', 'utf8'));
});
