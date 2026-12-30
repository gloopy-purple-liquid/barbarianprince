import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { sections } from '../engine/sections.ts';
import { spot } from './lookup.ts';
import { notesFor } from './notes.ts';
import { caravan, choices, paragraphsTold } from './opening.ts';
import { happened, now, reading } from './store.ts';

/** Text with its section numbers turned into links. */
export function Linked({ text }: { text: string }) {
  const out: ComponentChildren[] = [];
  let at = 0;
  for (const m of text.matchAll(/\b[er]\d{3}\b/g)) {
    out.push(text.slice(at, m.index));
    out.push(sections[m[0]] ? <button class="ref" onClick={() => { reading.value = m[0]; }}>{m[0]}</button> : m[0]);
    at = m.index + m[0].length;
  }
  return <>{out}{text.slice(at)}</>;
}

export function Booklet() {
  const { state, prompt, review } = now.value!, box = useRef<HTMLElement>(null), current = state.trail.at(-1) ?? prompt.sectionId;
  // The prompt's own section, unless the trail has gone on to a reference the prompt belongs to.
  const main = review ? review.section : sections[prompt.sectionId] ? prompt.sectionId : current, id = reading.value ?? main, s = sections[id];
  // What was just rolled here; failing that, the row the coming roll will use.
  const rolled = happened.value.findLast(l => l.section === id && l.roll);
  const landed = review?.section === id ? review.spot : rolled ? spot(id, rolled.text, state.hex, rolled.roll!.total) : null;
  const aim = !review && prompt.kind === 'roll' && prompt.sectionId === id ? spot(id, prompt.purpose, state.hex) : null;
  const told = id === 'e001' ? s.body.slice(0, paragraphsTold(state, prompt)) : s.body, landing = id === 'e001' ? caravan(state) : undefined;
  const notes = notesFor(id);
  let tables = 0;
  // Long tables: bring the marked row into view.
  useEffect(() => {
    const row = box.current?.querySelector<HTMLElement>('tr.aim') ?? box.current?.querySelector<HTMLElement>('tr.rolled'), page = box.current?.closest<HTMLElement>('.page');
    if (!row || !page) return;
    const r = row.getBoundingClientRect(), p = page.getBoundingClientRect();
    if (r.top < p.top || r.bottom > p.bottom) page.scrollTop += r.top - p.top - (p.height - r.height) / 2;
  }, [id]);
  const trail = (review ? [main] : [...new Set([...(state.today.action ? ['r203'] : []), ...state.trail, main])]).filter(t => sections[t]);
  return (
    <article ref={box}>
      <nav class="trail" aria-label="How you got here">
        {reading.value ? <button onClick={() => { reading.value = null; }}>Back to {main}</button>
          : trail.length > 1 && trail.map((t, i) => <>{i > 0 && ' › '}<button class="ref" aria-current={t === main ? 'page' : undefined} onClick={() => { reading.value = t === main ? null : t; }}>{t}</button></>)}
      </nav>
      <h2><span class="no">{id}</span> {s.title}</h2>
      {told.map((b, i) => {
        if ('p' in b && i === 1 && landing) return <p>{choices(b.p, landing).map(c => (c.chosen ? <mark>{c.text}</mark> : c.text))}</p>;
        if ('p' in b) return <p><Linked text={b.p} /></p>;
        const n = tables++, hit = landed?.table === n ? landed : null, next = aim?.table === n ? aim.row : undefined;
        const mark = <span aria-label="Rolled">▸ </span>;
        return (
          <div class="table"><table>
            {b.table.head.length > 0 && <thead><tr>{b.table.head.map(h => <th>{h}</th>)}</tr></thead>}
            <tbody>{b.table.rows.map((r, y) => {
              const on = hit?.row === y;
              return <tr class={[on && 'rolled', next === y && 'aim'].filter(Boolean).join(' ')}>{r.map((c, x) => {
                const cell = on && hit!.col === x;
                return <td class={cell ? 'hit' : ''} colSpan={x === r.length - 1 ? Math.max(1, b.table.head.length - x) : 1}>{(cell || (on && hit!.col === undefined && x === 0)) && mark}<Linked text={c} /></td>;
              })}</tr>;
            })}</tbody>
          </table></div>
        );
      })}
      {s.erratum && <aside><strong>Official correction.</strong> <Linked text={s.erratum} /></aside>}
      {notes.length > 0 && told.length === s.body.length && <details class="notes" key={id}><summary>{notes.length} note{notes.length === 1 ? '' : 's'} on unclear rules</summary>
        {notes.map(n => <aside><Linked text={n.issue} /> <strong>In this game:</strong> <Linked text={n.ruling} /></aside>)}</details>}
    </article>
  );
}
