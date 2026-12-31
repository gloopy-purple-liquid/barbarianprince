// Derives data/tables.json from the imported sections, so the text shown and the rules used cannot drift apart.
import { readFileSync, writeFileSync } from 'node:fs';
import type { Block, Section } from '../src/engine/sections.ts';
import type { Tables } from '../src/engine/tables.ts';

const at = (p: string) => new URL('../' + p, import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(at(p), 'utf8'));
const events: Record<string, Section> = read('data/sections/events.json'), rules: Record<string, Section> = read('data/sections/rules.json');

type T = { head: string[]; rows: string[][] };
const tablesOf = (s: Section) => s.body.filter((b): b is Extract<Block, { table: unknown }> => 'table' in b).map(b => b.table as T);

/** Broken references, corrected as listed in data/rulings.json. */
const refFixes: Record<string, Record<string, string>> = { e005: { r119: 'r319' }, e006: { 'bribe to hire (10) r322': 'r332' } };

const names: Record<string, string> = { 'Cross River': 'river', 'On Road': 'road' };
const travel = Object.fromEntries(tablesOf(rules.r207)[0].rows.map(([name, lost, event, ...rest]) => [
  names[name] ?? name.toLowerCase(),
  { lost: lost === 'never' ? null : parseInt(lost), event: parseInt(event), refs: rest.slice(0, 6), hunt: rest[6] === 'yes', fodder: rest[7] === 'yes' },
]));
const refs = Object.fromEntries(tablesOf(rules.r231)[0].rows.map(([r, ...six]) => [r, six]));
const treasure = Object.fromEntries(tablesOf(rules.r226)[0].rows.map(([code, ...six]) => [code, six.length === 6 ? six : Array(6).fill('0')]));

const words: Record<string, number> = { One: 1, Two: 2, Three: 3, Five: 5, Six: 6 };
const combat: Record<string, number> = {};
for (const t of tablesOf(rules.r220))
  for (const [totals, wounds] of t.rows)
    if (/^\w+ wounds?$/.test(wounds)) for (const n of totals.split(',')) combat[String(parseInt(n))] = words[wounds.split(' ')[0]];

const options: Tables['options'] = {};
for (const s of Object.values(events)) {
  const t = tablesOf(s).find(t => /^die roll/.test(t.head[0] ?? ''));
  if (!t) continue;
  options[s.id] = {};
  t.head.slice(1).forEach((h, i) => {
    const col: Record<number, { ref: string; amount?: number; label: string }> = {};
    for (const r of t.rows) {
      const m = r[i + 1]?.match(/^\W*(.*?)\s*([er]\d{3})\s*(?:\((\d+)\))?$/);
      // A few cells name an outcome instead of a section, for example "roll again".
      const words = r[i + 1]?.replace(/^\W+/, '');
      if (!m) { if (words) col[parseInt(r[0])] = { ref: 'special', label: words }; continue; }
      const amount = m[1].match(/\((\d+)\)/)?.[1] ?? m[3];
      col[parseInt(r[0])] = { ref: refFixes[s.id]?.[m[2]] ?? refFixes[s.id]?.[r[i + 1]] ?? m[2], ...(amount ? { amount: +amount } : {}), label: m[1] };
    }
    options[s.id][h.replace(/\W/g, '').toLowerCase()] = col;
  });
}
writeFileSync(at('data/tables.json'), JSON.stringify({ travel, refs, treasure, combat, options }, null, 1) + '\n');
console.log('tables:', Object.keys(options).length, 'events with options');
