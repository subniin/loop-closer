import { describe, expect, test } from 'vitest';
import { buildSuggestion, candidateRows, rankCandidates } from '../../src/domain/mapping';
import { DEFAULT_SIGNAL_CONFIG as CFG } from '../../src/domain/types';
import { caliper, NOW, toolWearLinks } from '../fixtures';

const { snap, toolWear, wrongOffset } = caliper();
const links = toolWearLinks(toolWear);

describe('rankCandidates', () => {
  test('best word overlap first', () => {
    const ranked = rankCandidates('Bore oversize found at customer, root cause tool wear on spindle', candidateRows(snap));
    expect(ranked.map((r) => r.riskLineageId)).toEqual([toolWear, wrongOffset]);
  });
  test('no overlap gives nothing', () => {
    expect(rankCandidates('unrelated paint scratch', candidateRows(snap))).toEqual([]);
  });
});

describe('buildSuggestion', () => {
  test('raises O and D to the evidence minimum with template rationale', () => {
    expect(buildSuggestion(snap, [toolWear], links, NOW, CFG)).toEqual([{ kind: 'rate', riskLineageId: toolWear, o: 5, d: 5,
      rationale: '4 linked CAPA/NCR issues in the last 90 days; O 3 is at or below 4. Linked issue(s) CAPA-1 reached the customer or escaped detection; D 3 rates detection as strong.' }]);
  });
  test('no change when evidence does not contradict ratings', () => {
    expect(buildSuggestion(snap, [wrongOffset], links, NOW, CFG)).toEqual([]);
  });
});
