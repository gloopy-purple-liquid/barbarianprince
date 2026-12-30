import { useEffect, useRef, useState } from 'preact/hooks';
import { dirBetween, hexInfo } from '../engine/board.ts';
import type { Prompt } from '../engine/types.ts';
import { Combat } from './combat.tsx';
import { Evening } from './evening.tsx';
import { Entry } from './log.tsx';
import { Manual } from './manual.tsx';
import { calendar } from './party.tsx';
import { act, happened, now, target } from './store.ts';
import { NewGame } from './app.tsx';

type Of<K extends Prompt['kind']> = Extract<Prompt, { kind: K }>;

export function PromptPanel() {
  const { state, prompt: p, promptNo: no, failed } = now.value!, box = useRef<HTMLElement>(null), lines = useRef<HTMLUListElement>(null);
  // Keep the keyboard on the main choice, so the game can be played without a mouse.
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('.main, .controls button:not([disabled])')?.focus({ preventScroll: true });
    if (lines.current) lines.current.scrollTop = lines.current.scrollHeight;
  }, [no]);
  const tonight = ['r215', 'r216', 'r217'].includes(p.sectionId) && p.kind !== 'over' && p.kind !== 'match';
  return (
    <section class="prompt" data-prompt ref={box} aria-label="What now">
      {happened.value.length > 0 && <ul class="happened" ref={lines} data-testid="happened" aria-live="polite">{happened.value.map(e => <li><Entry e={e} /></li>)}</ul>}
      {tonight && !failed && <Evening />}
      {!failed && <div class="controls" key={no}>
        {p.kind === 'choose' && <Choose p={p} no={no} />}
        {p.kind === 'roll' && <Roll p={p} no={no} />}
        {p.kind === 'amount' && <Amount p={p} no={no} />}
        {p.kind === 'hex' && <Travel p={p} no={no} from={state.hex} />}
        {p.kind === 'match' && <Combat p={p} no={no} />}
        {p.kind === 'manual' && <Manual p={p} no={no} />}
        {p.kind === 'over' && <End />}
      </div>}
    </section>
  );
}

function Choose({ p, no }: { p: Of<'choose'>; no: number }) {
  return <><p class="ask">{p.text}</p><div class="buttons">{p.options.map(o => (
    <button disabled={!!o.disabled} title={o.disabled} onClick={e => act(no, o.id, e)}>{o.label}{o.disabled && <small> {o.disabled}</small>}</button>))}</div></>;
}

function Roll({ p, no }: { p: Of<'roll'>; no: number }) {
  return <><p class="ask">{p.purpose}</p>
    {p.mods.length > 0 && <p class="mods">{p.mods.map(m => `${m.value > 0 ? '+' : '−'}${Math.abs(m.value)} ${m.label}`).join(', ')}</p>}
    <div class="buttons"><button class="main" onClick={e => act(no, null, e)}>Roll {['one die', 'two dice', 'three dice'][p.dice - 1]}</button></div></>;
}

function Amount({ p, no }: { p: Of<'amount'>; no: number }) {
  const [n, setN] = useState(p.suggested ?? p.min), ok = Number.isInteger(n) && n >= p.min && n <= p.max;
  return <form onSubmit={e => { e.preventDefault(); if (ok) act(no, n, e); }}><p class="ask">{p.text}</p>
    <div class="buttons"><input class="main" type="number" aria-label={`From ${p.min} to ${p.max}`} min={p.min} max={p.max} value={n} onInput={e => setN(e.currentTarget.valueAsNumber)} />
      <button type="button" onClick={() => setN(p.min)}>{p.min === 0 ? 'None' : p.min}</button><button type="button" onClick={() => setN(p.max)}>Most ({p.max})</button><button disabled={!ok}>OK</button></div></form>;
}

const WAY = { N: 'North', NE: 'Northeast', SE: 'Southeast', S: 'South', SW: 'Southwest', NW: 'Northwest' };
function Travel({ p, no, from }: { p: Of<'hex'>; no: number; from: string }) {
  return <><p class="ask">{p.text} Choose here or on the map.</p>
    <div class="buttons way">{p.hexes.map(h => {
      const { terrain, name } = hexInfo(h.id);
      return <button data-testid="destination" data-hex={h.id} class={target.value === h.id ? 'picked' : ''} onFocus={() => { target.value = h.id; }} onClick={e => act(no, h.id, e)}>
        <strong>{WAY[dirBetween(from, h.id)!]}</strong> {h.id} {name ? `${name}, ` : ''}{terrain}{h.note ? `, ${h.note}` : ''}<small>{h.lost === null ? 'Road: never lost' : `Lost ${h.lost}+${h.note === 'across the river' ? ' (and 8+ at the river)' : ''}`}, Event {h.event}+</small></button>;
    })}{p.canStop && <button onClick={e => act(no, 'stop', e)}>Stop here for today</button>}</div></>;
}

function End() {
  const { state } = now.value!, r = state.result!;
  return <div class="end"><h2>{r.won ? 'You have won' : 'You have lost'}</h2><p>{r.reason}</p><p>Your quest ended in {calendar(state.day).toLowerCase()}, after {state.day} day{state.day === 1 ? '' : 's'}. The whole story is under Journey.</p><NewGame /></div>;
}
