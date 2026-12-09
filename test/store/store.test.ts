import { describe, expect, test } from 'vitest';
import { chunkRows } from '../../src/store/chunk';
import { MemoryStore } from '../../src/store/memoryStore';
import { caliper, ncr } from '../fixtures';

describe('chunkRows', () => {
  test('2,000 large rows split under the request cap, order kept', () => {
    const rows = Array.from({ length: 2000 }, (_, i) => ({ i, text: 'x'.repeat(1000) }));
    const chunks = chunkRows(rows);
    expect(chunks.flat()).toEqual(rows);
    expect(Math.max(...chunks.map((c) => JSON.stringify(c).length))).toBeLessThanOrEqual(900_000);
  });
  test('size is measured in UTF-8 bytes (Korean text is 3 bytes per character)', () => {
    const rows = Array.from({ length: 1000 }, () => ({ text: '공구마모'.repeat(100) }));
    const max = Math.max(...chunkRows(rows).map((c) => Buffer.byteLength(JSON.stringify(c))));
    expect(max).toBeLessThanOrEqual(900_000);
  });
  test('empty input gives no chunks', () => {
    expect(chunkRows([])).toEqual([]);
  });
});

describe('MemoryStore', () => {
  const { snap, toolWear } = caliper();
  test('snapshot round trip and delete', async () => {
    const st = new MemoryStore();
    await st.writeSnapshot('r1', snap);
    expect(await st.readSnapshot('r1')).toEqual(snap);
    await st.deleteRevision('r1');
    expect((await st.readSnapshot('r1')).risks).toEqual([]);
  });
  test('upsertLink is unique per issue, FMEA and risk row', async () => {
    const st = new MemoryStore();
    const link = ncr('2026-12-01', toolWear);
    const l1 = await st.upsertLink(link);
    const l2 = await st.upsertLink({ ...link, id: 'other', linkSource: 'agent' });
    expect(l2.id).toBe(l1.id);
    expect(await st.listLinksByIssue(link.issueKey)).toHaveLength(1);
    expect((await st.listLinksByIssue(link.issueKey))[0].linkSource).toBe('agent');
  });
  test('config falls back to default', async () => {
    const st = new MemoryStore();
    expect(await st.getConfig('x', 7)).toBe(7);
    await st.setConfig('x', 9);
    expect(await st.getConfig('x', 7)).toBe(9);
  });
});

import { byCreated, byRevision } from '../../src/store/store';
test('records saved before createdAt existed still sort (by label / id)', () => {
  const old = (revLabel: string) => ({ id: revLabel.toLowerCase(), revLabel } as never);
  expect([old('C'), old('AA'), old('B')].sort(byRevision).map((r: { revLabel: string }) => r.revLabel)).toEqual(['B', 'C', 'AA']);
  expect([{ id: 'b' }, { id: 'a' }].sort(byCreated as never).map((r) => r.id)).toEqual(['a', 'b']);
});
