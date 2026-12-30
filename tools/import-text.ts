// Turns the Word files (converted to HTML in sources/) into data/sections/*.json.
// Wording is never changed here except through data/text-fixes.json.
import { readFileSync, writeFileSync } from 'node:fs';

export type Block = { p: string } | { table: { head: string[]; rows: string[][] } };
export interface Section { id: string; title: string; body: Block[]; source: 'retyped' | 'photo'; erratum?: string }
interface Fix { section: string; from: string; to: string; why: string }

const at = (p: string) => new URL('../' + p, import.meta.url);
const read = (p: string) => readFileSync(at(p), 'utf8');

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', nbsp: ' ', quot: '"' };
const clean = (html: string) => html
  .replace(/<br[^>]*>/g, ' ').replace(/<[^>]+>/g, '')
  .replace(/&(\w+);/g, (m, e) => entities[e] ?? m).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/\s+/g, ' ').trim();

function parse(file: string): Section[] {
  const html = read(file).replace(/^[\s\S]*<body[^>]*>/, '');
  const out: Section[] = [];
  let cur: Section | null = null;
  const para = (inner: string) => {
    const text = clean(inner);
    // A heading may be glued to the end of the previous paragraph.
    const m = inner.match(/^([\s\S]*?)<b>((?:<[^>]+>|\s)*[erR]\d{3}[a-z]?[\s\S]*)$/);
    if (m) {
      const h = clean('<b>' + m[2]).match(/^([erR]\d{3})\s+(\D.*)$/);
      if (h && !/^\(/.test(h[2]) && h[2].length < 90) {
        const before = clean(m[1]);
        if (before && cur) cur.body.push({ p: before });
        cur = { id: h[1].toLowerCase(), title: h[2].trim(), body: [], source: 'retyped' };
        out.push(cur);
        return;
      }
    }
    if (text && cur) cur.body.push({ p: text });
  };
  for (const m of html.matchAll(/<table[\s\S]*?<\/table>|<(p|li|h\d)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    if (!m[0].startsWith('<table')) { para(m[2]); continue; }
    const rows = [...m[0].matchAll(/<tr[\s\S]*?<\/tr>/g)].map(r =>
      [...r[0].matchAll(/<td[\s\S]*?<\/td>/g)].map(c => clean(c[0].replace(/<\/p>/g, ' '))))
      .filter(r => r.some(Boolean));
    if (!rows.length || !cur) continue;
    const headed = /^(die|dice)?\s*roll|^wealth|^terrain|^ref/i.test(rows[0][0]) || !/\d/.test(rows[0].join(''));
    (cur as Section).body.push({ table: headed ? { head: rows[0], rows: rows.slice(1) } : { head: [], rows } });
  }
  return out;
}

function applyFixes(all: Map<string, Section>, fixes: Fix[]) {
  for (const f of fixes) {
    const s = all.get(f.section);
    if (!s) throw new Error(`fix for missing section ${f.section}`);
    const json = JSON.stringify([s.title, s.body]);
    const n = json.split(JSON.stringify(f.from).slice(1, -1)).length - 1;
    if (n !== 1) throw new Error(`${f.section}: "${f.from}" found ${n} times, expected 1`);
    [s.title, s.body] = JSON.parse(json.replace(JSON.stringify(f.from).slice(1, -1), () => JSON.stringify(f.to).slice(1, -1)));
  }
}

// The travel sheet is the one page we have a photo of; the photo wins over the retyped file.
function useTravelPhoto() {
  const photo = JSON.parse(read('sources/travel-sheet-1981.json')) as { r207: string[][]; cells: [string, number, string][] };
  const r207 = all.get('r207')!, r231 = all.get('r231')!, r281 = all.get('r281')!, r226 = all.get('r226')!;
  r207.title = 'Travel Table';
  r207.body = [{ table: { head: ['Terrain type', 'Lost', 'Event', '1', '2', '3', '4', '5', '6', 'hunt', 'fodder'], rows: photo.r207 } }];
  const refs = r281.body.find(b => 'table' in b) as { table: { head: string[]; rows: string[][] } };
  r281.body = r281.body.slice(0, 1);
  const [head, ...rows] = refs.table.rows;
  for (const [ref, die, id] of photo.cells) rows.find(r => r[0] === ref)![die] = id;
  r231.title = 'Travelling Event References (r231 to r280)';
  r231.body.push({ table: { head, rows: rows.filter(r => /^r2\d\d$/.test(r[0])) } });
  r207.source = r231.source = r281.source = 'photo';
  // The header row of the treasure table spans two lines in the Word file.
  const t = (r226.body[0] as typeof refs).table;
  t.head = ['wealth code', ...t.rows.shift()!];
}

const all = new Map<string, Section>();
for (const f of ['sources/rules.html', 'sources/travel.html', 'sources/events.html'])
  for (const s of parse(f)) {
    if (all.has(s.id)) { console.warn('duplicate heading', s.id, s.title); all.get(s.id)!.body.push({ p: s.title }, ...s.body); }
    else all.set(s.id, s);
  }
// The rules file ends with its page footer.
const last = all.get('r343')!;
last.body = last.body.slice(0, last.body.findIndex(b => 'p' in b && b.p.startsWith('Barbarian Prince Copyright')));
const credits = all.get('e195')!;
credits.body = credits.body.slice(0, credits.body.findIndex(b => 'p' in b && b.p === 'Credits'));
useTravelPhoto();
applyFixes(all, JSON.parse(read('data/text-fixes.json')));
for (const e of JSON.parse(read('data/errata.json')) as { section: string; text: string; status: string }[])
  if (e.status === 'applied') all.get(e.section)!.erratum = e.text;

for (const [name, letter] of [['events', 'e'], ['rules', 'r']]) {
  const picked = [...all.values()].filter(s => s.id[0] === letter).sort((a, b) => a.id < b.id ? -1 : 1);
  writeFileSync(at(`data/sections/${name}.json`), JSON.stringify(Object.fromEntries(picked.map(s => [s.id, s])), null, 1) + '\n');
  console.log(name, picked.length);
}
