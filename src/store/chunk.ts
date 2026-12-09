/** Split rows into batches whose JSON size stays under maxBytes (Forge SQL caps requests at 1 MiB). */
export function chunkRows<T>(rows: T[], maxBytes = 900_000): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  let size = 2;
  for (const r of rows) {
    const n = Buffer.byteLength(JSON.stringify(r)) + 1;
    if (cur.length && size + n > maxBytes) { out.push(cur); cur = []; size = 2; }
    cur.push(r);
    size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}
