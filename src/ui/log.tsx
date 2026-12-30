import type { LogEntry } from '../engine/types.ts';
import { sections } from '../engine/sections.ts';
import { calendar } from './party.tsx';
import { now, open } from './store.ts';

const PIPS = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
/** One log line. A roll shows its dice and its arithmetic, in text as well as in pips. */
export function Entry({ e }: { e: LogEntry }) {
  const r = e.roll;
  return (
    <>
      {sections[e.section] && <button class="ref" onClick={() => { open(e.section); }}>{e.section}</button>} {e.people ? <strong class="people">{e.text}</strong> : e.text}
      {r && <span class="roll"> {r.dice.map(d => <span class="die" data-testid="die" aria-hidden="true">{PIPS[d - 1]}</span>)}
        {r.dice.join(' + ')}{r.mods.map(m => <span class="mod" title={m.label}> {m.value < 0 ? '−' : '+'} {Math.abs(m.value)}</span>)}
        {(r.dice.length > 1 || r.mods.length > 0) && <> = <strong>{r.total}</strong></>}
        {r.mods.length > 0 && <small> ({r.mods.map(m => `${m.value > 0 ? '+' : '−'}${Math.abs(m.value)} ${m.label}`).join(', ')})</small>}</span>}
    </>
  );
}

export function Journey() {
  const { state } = now.value!, days = [...new Set(state.log.map(l => l.day))].reverse();
  return (
    <article>
      <h2>Your journey</h2>
      {days.map(d => <section key={d}><h3>{calendar(d)}</h3><ol class="log">{state.log.filter(l => l.day === d).map(e => <li><Entry e={e} /></li>)}</ol></section>)}
    </article>
  );
}
