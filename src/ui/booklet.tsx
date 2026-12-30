import type { ComponentChildren } from 'preact';
import { sections } from '../engine/sections.ts';
import type { LogEntry } from '../engine/types.ts';
import { notesFor } from './notes.ts';
import { now, reading } from './store.ts';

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

/** Does the first cell of a row ("6,7,8", "11+", "2(or less)", "-1,3") cover this total? */
export function covers(cell: string, total: number): boolean {
  if (!/^\s*-?\d/.test(cell)) return false;
  if (/^\s*-?\d+\s*(\+|\(or more\))/.test(cell)) return total >= parseInt(cell);
  if (/or less/.test(cell)) return total <= parseInt(cell);
  const range = cell.match(/^\s*(\d+)\s*[-–]\s*(\d+)\s*$/);
  if (range) return total >= +range[1] && total <= +range[2];
  return cell.split(',').some(n => parseInt(n) === total);
}

const lastRoll = (log: LogEntry[], id: string) => log.slice(-40).reverse().find(l => l.section === id && l.roll)?.roll?.total;

export function Booklet() {
  const { state, prompt } = now.value!, current = state.trail.at(-1) ?? prompt.sectionId;
  // The prompt's own section, unless the trail has gone on to a reference the prompt belongs to.
  const main = sections[prompt.sectionId] ? prompt.sectionId : current, id = reading.value ?? main, s = sections[id];
  const total = lastRoll(state.log, id), notes = notesFor(id);
  const trail = [...new Set([...state.trail, main])].filter(t => sections[t]);
  return (
    <article>
      <nav class="trail" aria-label="How you got here">
        {reading.value ? <button onClick={() => { reading.value = null; }}>Back to {main}</button>
          : trail.length > 1 && trail.map((t, i) => <>{i > 0 && ' › '}<button class="ref" aria-current={t === main ? 'page' : undefined} onClick={() => { reading.value = t === main ? null : t; }}>{t}</button></>)}
      </nav>
      <h2><span class="no">{id}</span> {s.title}</h2>
      {s.body.map(b => 'p' in b ? <p><Linked text={b.p} /></p> : (
        <div class="table"><table>
          {b.table.head.length > 0 && <thead><tr>{b.table.head.map(h => <th>{h}</th>)}</tr></thead>}
          <tbody>{b.table.rows.map(r => {
            const hit = total !== undefined && covers(r[0], total);
            return <tr class={hit ? 'rolled' : ''}>{r.map((c, i) => <td>{i === 0 && hit && <span aria-label="Rolled">▸ </span>}<Linked text={c} /></td>)}</tr>;
          })}</tbody>
        </table></div>
      ))}
      {s.erratum && <aside><strong>Official correction.</strong> <Linked text={s.erratum} /></aside>}
      {notes.length > 0 && <details class="notes" key={id}><summary>{notes.length} note{notes.length === 1 ? '' : 's'} on unclear rules</summary>
        {notes.map(n => <aside><Linked text={n.issue} /> <strong>In this game:</strong> <Linked text={n.ruling} /></aside>)}</details>}
    </article>
  );
}
