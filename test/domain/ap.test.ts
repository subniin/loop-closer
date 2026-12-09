import { describe, expect, test } from 'vitest';
import { computeAp, EXAMPLE_AP_RULES, EXAMPLE_AP_LABEL } from '../../src/domain/ap';

describe('computeAp', () => {
  test('first matching rule wins', () => {
    expect(computeAp(9, 4, 2, EXAMPLE_AP_RULES)).toBe('H');
    expect(computeAp(7, 4, 7, EXAMPLE_AP_RULES)).toBe('H');
    expect(computeAp(5, 4, 2, EXAMPLE_AP_RULES)).toBe('M');
    expect(computeAp(3, 2, 2, EXAMPLE_AP_RULES)).toBe('L');
    expect(computeAp(9, 2, 3, EXAMPLE_AP_RULES)).toBe('M');
  });
  test('no rule matches gives L', () => {
    expect(computeAp(9, 9, 9, [])).toBe('L');
  });
  test('example label marks table as example', () => {
    expect(EXAMPLE_AP_LABEL).toBe("Example – replace with your organization's AP table");
  });
});
