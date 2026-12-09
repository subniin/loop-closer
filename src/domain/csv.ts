import { computeAp } from './ap';
import type { ApRule, Failure, FailureLink, FmeaType, FunctionRow, IdGen, RiskRow, Snapshot, StructureNode } from './types';

const COMMON = ['Function', 'Failure Effect', 'S', 'Failure Mode', 'Failure Cause', 'Prevention Control', 'O', 'Detection Control', 'D', 'Special Characteristic'];
export const PFMEA_HEADER = ['Process Step', 'Work Element', ...COMMON];
export const DFMEA_HEADER = ['Subsystem', 'Component', ...COMMON];

interface Record { cells: string[]; line: number }

/** RFC 4180 parser that also reports the 1-based line each record starts on. */
function parseRecords(text: string): Record[] {
  const src = text.replace(/^﻿/, '');
  const out: Record[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  const endRecord = () => {
    cells.push(cell);
    if (!(cells.length === 1 && cells[0] === '')) out.push({ cells, line: start });
    cells = [];
    cell = '';
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else { if (ch === '\n') line++; cell += ch; }
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { cells.push(cell); cell = ''; }
    else if (ch === '\r') continue;
    else if (ch === '\n') { endRecord(); line++; start = line; }
    else cell += ch;
  }
  if (cell !== '' || cells.length) endRecord();
  return out;
}

export function parseCsv(text: string): string[][] {
  return parseRecords(text).map((r) => r.cells);
}

function rating(v: string): number | null {
  const n = Number(v.trim());
  return Number.isInteger(n) && n >= 1 && n <= 10 && v.trim() !== '' ? n : null;
}

/** Normalize a flat FMEA CSV into the structure tree, failure chain and risk rows. */
export function importFmeaCsv(text: string, title: string, rules: ApRule[], newId: IdGen): { type: FmeaType; snapshot: Snapshot; warnings: string[] } {
  const [head, ...rows] = parseRecords(text);
  const header = (head?.cells ?? []).map((c) => c.trim()).join(',');
  let type: FmeaType;
  if (header === PFMEA_HEADER.join(',')) type = 'P';
  else if (header === DFMEA_HEADER.join(',')) type = 'D';
  else throw new Error('Unknown FMEA CSV header');

  const nodes: StructureNode[] = [];
  const functions: FunctionRow[] = [];
  const failures: Failure[] = [];
  const links: FailureLink[] = [];
  const risks: RiskRow[] = [];
  const warnings: string[] = [];
  const byKey = new Map<string, string>(); // dedupe key → id

  const rootId = newId();
  nodes.push({ id: rootId, lineageId: rootId, parentId: null, level: 1, label: title, kind: null });

  const once = (key: string, create: (id: string) => void): string => {
    const hit = byKey.get(key);
    if (hit) return hit;
    const id = newId();
    byKey.set(key, id);
    create(id);
    return id;
  };

  for (const { cells, line } of rows) {
    if (cells.length !== PFMEA_HEADER.length) { warnings.push(`Line ${line}: expected ${PFMEA_HEADER.length} columns, got ${cells.length}`); continue; }
    const [l2, l3, fnText, fe, sRaw, fm, fc, prevention, oRaw, detection, dRaw, special] = cells.map((c) => c.trim());
    const s = rating(sRaw), o = rating(oRaw), d = rating(dRaw);
    const bad = s === null ? 'S' : o === null ? 'O' : d === null ? 'D' : null;
    if (bad) { warnings.push(`Line ${line}: ${bad} must be an integer 1-10`); continue; }

    const l2Id = once(`n2|${l2}`, (id) => nodes.push({ id, lineageId: id, parentId: rootId, level: 2, label: l2, kind: null }));
    const l3Id = once(`n3|${l2Id}|${l3}`, (id) => nodes.push({ id, lineageId: id, parentId: l2Id, level: 3, label: l3, kind: null }));
    const fnId = once(`fn|${l3Id}|${fnText}`, (id) => functions.push({ id, lineageId: id, nodeId: l3Id, text: fnText, requirement: null }));
    const failure = (role: Failure['role'], txt: string, severity: number | null) =>
      once(`f|${fnId}|${role}|${txt}`, (id) => failures.push({ id, lineageId: id, functionId: fnId, role, text: txt, severity }));
    const feId = failure('FE', fe, s);
    const fe0 = failures.find((f) => f.id === feId)!;
    fe0.severity = Math.max(fe0.severity ?? 0, s!);
    const fmId = failure('FM', fm, null);
    const fcId = failure('FC', fc, null);
    const link = (from: string, to: string) => once(`l|${from}|${to}`, (id) => links.push({ id, lineageId: id, fromId: from, toId: to }));
    link(fmId, feId);
    link(fcId, fmId);
    once(`r|${fmId}|${fcId}`, (id) => risks.push({ id, lineageId: id, fmId, fcId, prevention, detection, s: 0, o: o!, d: d!, ap: 'L', specialChar: special || null }));
  }

  for (const r of risks) {
    const feIds = links.filter((l) => l.fromId === r.fmId).map((l) => l.toId);
    r.s = Math.max(...failures.filter((f) => feIds.includes(f.id)).map((f) => f.severity ?? 1));
    r.ap = computeAp(r.s, r.o, r.d, rules);
  }

  return { type, snapshot: { nodes, functions, failures, links, risks, actions: [], cp: [] }, warnings };
}
