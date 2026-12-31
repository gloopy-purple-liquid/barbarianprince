import { readFileSync } from 'node:fs';
import type { Section } from '../src/engine/sections.ts';
import type { Tables } from '../src/engine/tables.ts';

export interface Ruling { id: string; sections: string[]; issue: string; sources: string; ruling: string; why: string; decidedBy: string }
export interface Data { sections: Record<string, Section>; tables: Tables; rulings: Ruling[]; errata: { section: string }[]; fixes: { section: string }[] }

export function loadData(): Data {
  const read = (p: string) => JSON.parse(readFileSync(new URL('../data/' + p, import.meta.url), 'utf8'));
  return {
    sections: { ...read('sections/rules.json'), ...read('sections/events.json') },
    tables: read('tables.json'), rulings: read('rulings.json'), errata: read('errata.json'), fixes: read('text-fixes.json'),
  };
}

/** The first word of an option label tells which kind of section it must lead to. */
const families: [RegExp, RegExp][] = [
  [/^surprised/i, /^Surprised/], [/^surprise/i, /^Surprise$/], [/^attacked/i, /^Attacked/], [/^attack/i, /^Attack$/],
  [/^hide/i, /^Hide/], [/^bribe to hire/i, /^Bribe to Hire/], [/^bribe.*pass/i, /^Bribe to Pass/], [/^bribe/i, /^Bribe/], [/^(\*?pass)/i, /^Pass/], [/^escapee/i, /^Escapee/],
  [/^escape.*(mtd|mounted)/i, /Mounted/], [/^escape.*fly/i, /Flying/], [/^escape/i, /^Escape(?!e)/],
  [/^conver/i, /^Conversation/], [/^inquiry/i, /Inquiry/], [/^looter/i, /^Looter/], [/^hireling/i, /Hirelings/],
  [/^plead/i, /^Plead/], [/^ally/i, /^Ally/], [/^battle/i, /^Battle/],
];

export function checkData(d: Data): string[] {
  const out: string[] = [];
  const ruled = (id: string, ref: string) => d.rulings.some(r => r.sections.includes(id) && r.issue.includes(ref));
  const exists = (ref: string) => ref in d.sections || ref in d.tables.refs;

  for (const s of Object.values(d.sections))
    for (const [, ref] of JSON.stringify(s.body).matchAll(/\b([er]\d{3})\b/g))
      if (!exists(ref) && !ruled(s.id, ref) && !/do not exist|There are no sections|and up/.test(JSON.stringify(s.body))) out.push(`${s.id}: ${ref} does not exist`);

  for (const [id, opts] of Object.entries(d.tables.options))
    for (const [opt, col] of Object.entries(opts)) {
      const rolls = Object.keys(col).map(Number);
      const lo = Math.min(...rolls), hi = Math.max(...rolls);
      if (lo > 1 || hi < 6 || rolls.length !== hi - lo + 1) out.push(`${id} ${opt}: die rolls ${rolls.join(',')} have a gap`);
      for (const [roll, r] of Object.entries(col)) {
        if (r.ref === 'special') continue;
        const title = d.sections[r.ref]?.title;
        if (!title) { out.push(`${id} ${opt} ${roll}: ${r.ref} does not exist`); continue; }
        const fam = families.find(([l]) => l.test(r.label));
        if (fam && !fam[1].test(title.replace(/\s*\(.*\)/, '')) && !ruled(id, r.ref)) out.push(`${id} ${opt} ${roll}: "${r.label}" leads to ${r.ref} ${title}`);
      }
    }

  for (const [ref, six] of Object.entries(d.tables.refs)) if (six.length !== 6 || !six.every(exists)) out.push(`${ref}: bad row`);
  for (const [code, six] of Object.entries(d.tables.treasure)) if (six.length !== 6) out.push(`treasure ${code}: bad row`);
  for (const x of [...d.rulings.flatMap(r => r.sections), ...d.errata.map(e => e.section), ...d.fixes.map(f => f.section)])
    if (!(x in d.sections)) out.push(`list entry for missing section ${x}`);
  return out;
}

if (import.meta.main) {
  const problems = checkData(loadData());
  console.log(problems.length ? problems.join('\n') : 'data ok');
  process.exitCode = problems.length ? 1 : 0;
}
