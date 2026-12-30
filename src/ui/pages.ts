import { sections } from '../engine/sections.ts';

export interface Table { head: string[]; rows: string[][] }
export type Block = { p: string } | { table: Table };

const LABEL = /(?<![\w(+-])((?:\d+|l)(?:[,.] ?\d+)*)( ?\(or (?:less|more)\))?\s*-\s*(?=[\w"(])/g;
/** The booklet's "l" for a one, and its full stops between numbers. */
const numbers = (s: string) => s.replace('l', '1').split(/[,.] ?/).map(Number);

/** Finds "1-this; 2,3-that; ... 6-other" in running text, and sets each result on a line of its own. No word is changed. */
export function setOut(p: string): Block[] {
  const all = [...p.matchAll(LABEL)].map(m => ({ from: m.index, to: m.index + m[0].length, ns: numbers(m[1]), or: m[2]?.trim() }));
  for (let i = 0; i < all.length; i++) {
    let end = i;
    while (end + 1 < all.length && all[end + 1].ns[0] === all[end].ns.at(-1)! + 1) end++;
    const run = all.slice(i, end + 1), first = run[0].ns[0], last = run.at(-1)!.ns.at(-1)!;
    if (run.length < 2 || first > 2 || (last !== 6 && last !== 12)) { i = end; continue; }
    const rest = p.slice(run.at(-1)!.to), stop = rest.search(/[.;](?=\s|$)/), cut = stop < 0 ? rest.length : stop;
    const rows = run.map((r, k) => [r.ns.join(',') + (r.or ? ` ${r.or}` : ''), k < run.length - 1 ? p.slice(r.to, run[k + 1].from).replace(/[;,\s]+$/, '') : rest.slice(0, cut)]);
    if (rows.some(r => r[1] === 'NE')) { i = end; continue; } // the six directions read well enough as they are
    const before = p.slice(0, run[0].from).trim(), after = rest.slice(cut + 1).trim();
    return [...(before ? [{ p: before }] : []), { table: { head: [], rows } }, ...(after ? setOut(after) : [])];
  }
  return [{ p }];
}

const cache = new Map<string, Block[]>();
/** A page of the booklet as it is shown. e001 is told step by step, so it stays as printed. */
export function pageBlocks(id: string): Block[] {
  let page = cache.get(id);
  if (!page) cache.set(id, page = id === 'e001' ? sections[id].body : (sections[id]?.body ?? []).flatMap(b => ('p' in b ? setOut(b.p) : [b])));
  return page;
}
export const pageTables = (id: string): Table[] => pageBlocks(id).flatMap(b => ('table' in b ? [b.table] : []));
