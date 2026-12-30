import { sections } from '../engine/sections.ts';

export interface Table { head: string[]; rows: string[][] }
export type Block = { p: string } | { table: Table } | { heading: string; items: string[] };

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

/** A line that ends in a dash opens a list, which goes on for as long as the lines are not whole sentences (r203). */
function lists(blocks: Block[]): Block[] {
  const out: Block[] = [];
  let open: { heading: string; items: string[] } | null = null;
  for (const b of blocks) {
    if ('p' in b && / -$/.test(b.p)) out.push(open = { heading: b.p.slice(0, -2), items: [] });
    else if (open && 'p' in b && !/[.:]$/.test(b.p)) open.items.push(b.p);
    else { open = null; out.push(b); }
  }
  return out;
}

const cache = new Map<string, Block[]>();
/** A page of the booklet as it is shown, or its first few paragraphs. */
export function pageBlocks(id: string, paragraphs = Infinity): Block[] {
  if (paragraphs < Infinity) return sections[id].body.slice(0, paragraphs).flatMap(b => ('p' in b ? setOut(b.p) : [b]));
  let page = cache.get(id);
  if (!page) cache.set(id, page = lists((sections[id]?.body ?? []).flatMap(b => ('p' in b ? setOut(b.p) : [b]))));
  return page;
}
export const pageTables = (id: string): Table[] => pageBlocks(id).flatMap(b => ('table' in b ? [b.table] : []));
