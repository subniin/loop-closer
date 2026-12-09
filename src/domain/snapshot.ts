import { computeAp } from './ap';
import type { ApRule, IdGen, ProposalChange, Snapshot } from './types';

/** Copy a snapshot with fresh ids. Lineage ids stay, so revisions can be diffed row by row. */
export function cloneSnapshot(s: Snapshot, newId: IdGen): Snapshot {
  const map = new Map<string, string>();
  const fresh = (old: string) => { const id = newId(); map.set(old, id); return id; };
  const ref = (old: string) => map.get(old) ?? old;
  const refN = (old: string | null) => (old === null ? null : ref(old));

  // Assign every new id first, then rewrite references in a second pass.
  const nodes = s.nodes.map((n) => ({ ...n, id: fresh(n.id) }));
  const functions = s.functions.map((f) => ({ ...f, id: fresh(f.id) }));
  const failures = s.failures.map((f) => ({ ...f, id: fresh(f.id) }));
  const links = s.links.map((l) => ({ ...l, id: fresh(l.id) }));
  const risks = s.risks.map((r) => ({ ...r, id: fresh(r.id) }));
  const actions = s.actions.map((a) => ({ ...a, id: fresh(a.id) }));
  const cp = s.cp.map((c) => ({ ...c, id: fresh(c.id), userEdited: [...c.userEdited] }));

  return {
    nodes: nodes.map((n) => ({ ...n, parentId: refN(n.parentId) })),
    functions: functions.map((f) => ({ ...f, nodeId: ref(f.nodeId) })),
    failures: failures.map((f) => ({ ...f, functionId: ref(f.functionId) })),
    links: links.map((l) => ({ ...l, fromId: ref(l.fromId), toId: ref(l.toId) })),
    risks: risks.map((r) => ({ ...r, fmId: ref(r.fmId), fcId: ref(r.fcId) })),
    actions: actions.map((a) => ({ ...a, riskId: ref(a.riskId) })),
    cp: cp.map((c) => ({ ...c, riskId: refN(c.riskId), stepNodeId: ref(c.stepNodeId) })),
  };
}

/** Apply proposal changes to a copy of the snapshot (ids kept) and recompute AP on touched rows. */
export function applyProposal(s: Snapshot, changes: ProposalChange[], rules: ApRule[], newId: IdGen): Snapshot {
  const out: Snapshot = structuredClone(s);
  const touched = new Set<string>();
  const risk = (lineageId: string) => {
    const r = out.risks.find((x) => x.lineageId === lineageId);
    if (!r) throw new Error(`Unknown risk lineage ${lineageId}`);
    return r;
  };

  for (const c of changes) {
    if (c.kind === 'rate') {
      const r = risk(c.riskLineageId);
      if (c.o !== undefined) r.o = c.o;
      if (c.d !== undefined) r.d = c.d;
      touched.add(r.id);
    } else if (c.kind === 'addControl') {
      const r = risk(c.riskLineageId);
      r[c.control] = r[c.control] ? `${r[c.control]}; ${c.text}` : c.text;
      touched.add(r.id);
    } else {
      const fm = out.failures.find((f) => f.role === 'FM' && f.lineageId === c.fmLineageId);
      if (!fm) throw new Error(`Unknown FM lineage ${c.fmLineageId}`);
      const s0 = out.risks.find((r) => r.fmId === fm.id)?.s ?? 1;
      const fcId = newId();
      out.failures.push({ id: fcId, lineageId: fcId, functionId: fm.functionId, role: 'FC', text: c.text, severity: null });
      const linkId = newId();
      out.links.push({ id: linkId, lineageId: linkId, fromId: fcId, toId: fm.id });
      const riskId = newId();
      out.risks.push({ id: riskId, lineageId: riskId, fmId: fm.id, fcId, prevention: c.prevention, detection: c.detection, s: s0, o: c.o, d: c.d, ap: 'L', specialChar: null });
      touched.add(riskId);
    }
  }

  for (const r of out.risks) if (touched.has(r.id)) r.ap = computeAp(r.s, r.o, r.d, rules);
  return out;
}
