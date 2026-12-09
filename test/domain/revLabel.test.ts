import { expect, test } from 'vitest';
import { nextRevLabel } from '../../src/domain/revLabel';

test('nextRevLabel increments base-26 letters', () => {
  expect(nextRevLabel(null)).toBe('A');
  expect(nextRevLabel('B')).toBe('C');
  expect(nextRevLabel('Z')).toBe('AA');
  expect(nextRevLabel('AZ')).toBe('BA');
});
