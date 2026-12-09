import { describe, expect, test } from 'vitest';
import { importFmeaCsv, parseCsv } from '../../src/domain/csv';
import { EXAMPLE_AP_RULES } from '../../src/domain/ap';
import { CALIPER_CSV, seqIds } from '../fixtures';

describe('parseCsv', () => {
  test('handles BOM, quoted commas and newlines, blank lines', () => {
    expect(parseCsv('﻿a,"b,c","d\ne"\n\n1,2,3')).toEqual([['a', 'b,c', 'd\ne'], ['1', '2', '3']]);
  });
  test('handles escaped quotes and CRLF', () => {
    expect(parseCsv('"say ""hi""",x\r\n1,2\r\n')).toEqual([['say "hi"', 'x'], ['1', '2']]);
  });
});

describe('importFmeaCsv', () => {
  const r = importFmeaCsv(CALIPER_CSV, 'Caliper machining', EXAMPLE_AP_RULES, seqIds());

  test('detects PFMEA and builds one risk row per FM x FC', () => {
    expect(r.type).toBe('P');
    expect(r.snapshot.risks).toHaveLength(2);
    expect(r.snapshot.failures.filter((f) => f.role === 'FM')).toHaveLength(1);
    expect(r.snapshot.risks[0]).toMatchObject({ s: 8, o: 3, d: 3, ap: 'L', specialChar: 'SC' });
    expect(r.snapshot.risks[1].specialChar).toBeNull();
  });
  test('builds three-level structure and failure chain links', () => {
    expect(r.snapshot.nodes.map((n) => [n.level, n.label])).toEqual([[1, 'Caliper machining'], [2, 'Op30 Bore'], [3, 'Spindle (Machine)']]);
    expect(r.snapshot.links).toHaveLength(3); // FM→FE, FC1→FM, FC2→FM
    expect(r.snapshot.risks.every((x) => x.lineageId === x.id)).toBe(true);
  });
  test('skips bad rows with line-numbered warning', () => {
    expect(r.warnings).toEqual(['Line 4: O must be an integer 1-10']);
  });
  test('rejects unknown header', () => {
    expect(() => importFmeaCsv('a,b\n1,2', 't', EXAMPLE_AP_RULES, seqIds())).toThrow('Unknown FMEA CSV header');
  });
  test('detects DFMEA header', () => {
    const d = importFmeaCsv(CALIPER_CSV.replace('Process Step,Work Element', 'Subsystem,Component'), 'Caliper', EXAMPLE_AP_RULES, seqIds());
    expect(d.type).toBe('D');
  });
  test('wrong column count is a warning', () => {
    const bad = importFmeaCsv(CALIPER_CSV.split('\n')[0] + '\nonly,three,cols\n', 't', EXAMPLE_AP_RULES, seqIds());
    expect(bad.warnings).toEqual(['Line 2: expected 12 columns, got 3']);
  });
});
