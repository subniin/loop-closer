import { describe, expect, test } from 'vitest';
import { MemoryStore } from '../../src/store/memoryStore';
import { FakeJira } from '../../src/jira/fakeJira';
import { assertCanSeeIssue, assertRole } from '../../src/services/permissions';
import { ForbiddenError } from '../../src/services/errors';
import { NOW, seqIds } from '../fixtures';

const make = () => {
  const store = new MemoryStore();
  const jira = new FakeJira();
  return { store, jira, deps: { store, jira, newId: seqIds(), now: () => NOW } };
};

describe('assertRole', () => {
  test('configured groups gate each role; empty list means everyone', async () => {
    const { store, jira, deps } = make();
    await expect(assertRole(deps, 'anyone', 'approve')).resolves.toBeUndefined();
    await store.setConfig('roles', { read: [], write: ['quality'], approve: ['fmea-approvers'] });
    jira.groups['acc1'] = ['quality'];
    await expect(assertRole(deps, 'acc1', 'read')).resolves.toBeUndefined();
    await expect(assertRole(deps, 'acc1', 'write')).resolves.toBeUndefined();
    await expect(assertRole(deps, 'acc1', 'approve')).rejects.toBeInstanceOf(ForbiddenError);
  });
  test('site and Jira admins pass every role', async () => {
    const { store, jira, deps } = make();
    await store.setConfig('roles', { read: ['x'], write: ['x'], approve: ['x'] });
    jira.groups['admin'] = ['site-admins'];
    jira.groups['jadmin'] = ['jira-admins-one-atlas'];
    await expect(assertRole(deps, 'admin', 'approve')).resolves.toBeUndefined();
    await expect(assertRole(deps, 'jadmin', 'write')).resolves.toBeUndefined();
  });
});

describe('assertCanSeeIssue', () => {
  test('hidden issues are forbidden', async () => {
    const { jira, deps } = make();
    jira.hidden.add('SEC-1');
    await expect(assertCanSeeIssue(deps, 'SEC-1')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(assertCanSeeIssue(deps, 'CAPA-1')).resolves.toBeUndefined();
  });
});

import { redactSignals } from '../../src/services/permissions';
describe('redactSignals', () => {
  test('issue keys the user cannot see are removed from signal details', async () => {
    const { jira, deps } = make();
    jira.hidden.add('SEC-1');
    const out = await redactSignals(deps, [
      { kind: 'D_OVERRATED', fmeaId: 'f', riskLineageId: 'r', detail: { issueKeys: ['QC-1', 'SEC-1'], d: 3 } },
      { kind: 'STALE_AFTER_CAPA', fmeaId: 'f', riskLineageId: 'r', detail: { issueKey: 'SEC-1', closedAt: 'x' } },
    ]);
    expect(out[0].detail).toEqual({ issueKeys: ['QC-1'], hiddenIssues: 1, d: 3 });
    expect(out[1].detail).toEqual({ issueKey: null, hiddenIssues: 1, closedAt: 'x' });
  });
});
