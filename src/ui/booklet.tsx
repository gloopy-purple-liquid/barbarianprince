import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { sections } from '../engine/sections.ts';
import { spot } from './lookup.ts';
import { notesFor } from './notes.ts';
import { caravan, choices, paragraphsTold } from './opening.ts';
import { pageBlocks } from './pages.ts';
import { gamePage, happened, now, open, path, reading } from './store.ts';

/** Text with its section numbers turned into links. */
export function Linked({ text }: { text: string }) {
  const out: ComponentChildren[] = [];
  let at = 0;
  for (const m of text.matchAll(/\b[er]\d{3}\b/g)) {
    out.push(text.slice(at, m.index));
    out.push(sections[m[0]] ? <button class="ref" onClick={() => { open(m[0]); }}>{m[0]}</button> : m[0]);
    at = m.index + m[0].length;
  }
  return <>{out}{text.slice(at)}</>;
}

export function Booklet() {
  const { state, prompt, review, visited } = now.value!, box = useRef<HTMLElement>(null);
  const main = gamePage.value!, id = reading.value ?? main, s = sections[id];
  // What was just rolled, and what is already settled about the coming roll.
  const rolled = id === 'r220' || prompt.kind !== 'roll' ? happened.value.findLast(l => l.section === id && l.roll) : undefined;
  const landed = review?.section === id ? review.spot : rolled ? spot(id, rolled.text, state, rolled.roll!.total) : null;
  const aim = !review && prompt.kind === 'roll' && main === id ? spot(prompt.sectionId, prompt.purpose, state, undefined, prompt.line) : null;
  const told = id === 'e001' ? s.body.slice(0, paragraphsTold(state, prompt)) : pageBlocks(id), landing = id === 'e001' ? caravan(state) : undefined;
  const notes = notesFor(id);
  let tables = 0;
  // Long tables: bring the marked row into view.
  useEffect(() => {
    const row = box.current?.querySelector<HTMLElement>('tr.aim, tr.rolled') ?? box.current?.querySelector<HTMLElement>('table.next'), page = box.current?.closest<HTMLElement>('.page');
    if (!row || !page) return;
    const r = row.getBoundingClientRect(), p = page.getBoundingClientRect();
    if (r.top < p.top || r.bottom > p.bottom) page.scrollTop += r.top - p.top - Math.max(0, (p.height - r.height) / 2);
  }, [id]);
  // While a result is being looked at, the pages after it are not given away.
  const trail = [...new Set([...(review ? visited.slice(0, visited.indexOf(main) + 1) : visited), main, ...path.value])];
  const previous = path.value.at(-2) ?? main;
  return (
    <article ref={box}>
      <nav class="trail" aria-label="How you got here">
        {reading.value && <button onClick={() => open(previous)}>Back to {previous}</button>}
        {trail.length > 1 && trail.map((t, i) => <>{i > 0 && ' › '}<button class="ref" aria-current={t === id ? 'page' : undefined} onClick={() => open(t)}>{t}</button></>)}
      </nav>
      <h2><span class="no">{id}</span> {s.title}</h2>
      {told.map((b, i) => {
        if ('p' in b && i === 1 && landing) return <p>{choices(b.p, landing).map(c => (c.chosen ? <mark>{c.text}</mark> : c.text))}</p>;
        if ('p' in b) return <p><Linked text={b.p} /></p>;
        const n = tables++, hit = landed?.table === n ? landed : null, next = aim?.table === n ? aim : null, column = next && next.row === undefined ? next.col : undefined;
        const mark = <span aria-label="Rolled">▸ </span>;
        return (
          <div class="table"><table class={[next && 'next', b.table.head.length === 0 && b.table.rows.every(r => r.length === 2) && 'list'].filter(Boolean).join(' ')}>
            {b.table.head.length > 0 && <thead><tr>{b.table.head.map((h, x) => <th class={x === column ? 'aim' : ''}>{h}</th>)}</tr></thead>}
            <tbody>{b.table.rows.map((r, y) => {
              const on = hit?.row === y;
              return <tr class={[on && 'rolled', next?.row === y && 'aim'].filter(Boolean).join(' ')}>{r.map((c, x) => {
                const cell = on && hit!.col === x;
                return <td class={cell ? (hit!.made === false ? 'missed' : 'hit') : x === column || (next?.row === y && next.col === x) ? 'aim' : ''} colSpan={x === r.length - 1 ? Math.max(1, b.table.head.length - x) : 1}>{(cell || (on && hit!.col === undefined && x === 0)) && mark}<Linked text={c} /></td>;
              })}</tr>;
            })}</tbody>
          </table></div>
        );
      })}
      {s.erratum && <aside><strong>Official correction.</strong> <Linked text={s.erratum} /></aside>}
      {notes.length > 0 && told.length >= s.body.length && <details class="notes" key={id}><summary>{notes.length} note{notes.length === 1 ? '' : 's'} on unclear rules</summary>
        {notes.map(n => <aside><Linked text={n.issue} /> <strong>In this game:</strong> <Linked text={n.ruling} /></aside>)}</details>}
    </article>
  );
}
