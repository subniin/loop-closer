import { expect, test, vi } from 'vitest';

// Stand-in for signal_cache with its (fmea_id, seq) primary key.
const rows = new Map<string, string>();
vi.mock('../../src/store/migrations', () => ({ runMigrations: async () => {} }));
vi.mock('@forge/sql', () => ({
  sql: {
    prepare: (query: string) => ({
      bindParams: (...p: unknown[]) => ({
        execute: async () => {
          await Promise.resolve();
          if (query.startsWith('DELETE FROM signal_cache')) rows.clear();
          else for (let i = 0; i < p.length; i += 3) {
            const key = `${p[i]}/${p[i + 1]}`;
            if (rows.has(key) && !query.includes('ON DUPLICATE KEY UPDATE')) throw new Error(`Duplicate entry ${key}`);
            rows.set(key, p[i + 2] as string);
          }
          return { rows: [] };
        },
      }),
    }),
  },
}));

test('two recomputes of one FMEA at the same time do not collide', async () => {
  const { SqlStore } = await import('../../src/store/sqlStore');
  const signal = { kind: 'AP_HIGH_NO_ACTION' as const, fmeaId: 'f1', riskLineageId: 'r1', detail: {} };
  await Promise.all([new SqlStore().replaceSignals('f1', [signal]), new SqlStore().replaceSignals('f1', [signal])]);
  expect(rows.size).toBe(1);
});
