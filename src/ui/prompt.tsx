import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { dirBetween, hexInfo } from '../engine/board.ts';
import type { Prompt } from '../engine/types.ts';
import { BattleChoice } from './battle.tsx';
import { Evening } from './evening.tsx';
import { Entry } from './log.tsx';
import { Manual } from './manual.tsx';
import { calendar } from './party.tsx';
import { spot } from './lookup.ts';
import { outlook } from './outlook.ts';
import { Dice } from './dice.tsx';
import { sections } from '../engine/sections.ts';
import { act, battle, battleShut, ended, goOn, happened, leadsOn, leaveField, mourned, now, rolling, takeBack, target, throwDice, thrown, turning, weighing } from './store.ts';
import { NewGame } from './app.tsx';

type Of<K extends Prompt['kind']> = Extract<Prompt, { kind: K }>;

/** What happened, and what the player can do. During a fight it stands under the figures. */
export function PromptPanel({ battle: onField = false }: { battle?: boolean }) {
  const { state, prompt: p, promptNo: no, failed, review, canTakeBack } = now.value!, box = useRef<HTMLElement>(null), lines = useRef<HTMLUListElement>(null);
  // Keep the keyboard on the main choice, so the game can be played without a mouse.
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('.main, .controls button:not([disabled])')?.focus({ preventScroll: true });
    weighing.value = null; // that was us, not the player
    if (lines.current) lines.current.scrollTop = lines.current.scrollHeight;
  }, [no, review, battle.value?.done]);
  const over = onField && battle.value?.done;
  const tonight = ['r215', 'r216', 'r217'].includes(p.sectionId) && p.kind !== 'over' && p.kind !== 'match';
  return (
    <section class={rolling.value ? 'prompt waiting' : 'prompt'} data-prompt ref={box} aria-label="What now">
      {thrown.value && <div class="thrown"><Dice count={thrown.value.length} faces={thrown.value} />You rolled {thrown.value.reduce((a, b) => a + b, 0)}</div>}
      {happened.value.length > 0 && <ul class="happened" ref={lines} data-testid="happened" aria-live="polite">{happened.value.map(e => <li><Entry e={e} /></li>)}</ul>}
      {onField && battle.value?.done && <div class="controls" key="done"><div class="buttons"><button class="main" onClick={leaveField}>Go on</button></div></div>}
      {!onField && battle.value && <p><button class={p.kind === 'match' && !review ? 'main' : ''} onClick={() => { battleShut.value = false; }}>Back to the fight</button></p>}
      {tonight && !failed && !review && <Evening />}
      {!over && review && turning.value && <p class="ask" role="status">On to {turning.value} {sections[turning.value].title}</p>}
      {!over && review && !turning.value && <div class="controls" key={'review' + no}>
        {review.note && <p class="ask">{review.note}</p>}
        <div class="buttons"><button class="main" onClick={goOn}>Go on{leadsOn.value && ` to ${leadsOn.value} ${sections[leadsOn.value].title}`}</button></div>
      </div>}
      {!over && !failed && !review && <div class="controls" key={no}>
        {p.kind === 'choose' && <Choose p={p} no={no} />}
        {p.kind === 'roll' && <Roll p={p} no={no} />}
        {p.kind === 'amount' && <Amount p={p} no={no} />}
        {p.kind === 'hex' && (p.anywhere ? <Anywhere p={p} no={no} /> : <Travel p={p} no={no} from={state.hex} />)}
        {p.kind === 'match' && onField && <BattleChoice p={p} no={no} />}
        {p.kind === 'manual' && <Manual p={p} no={no} />}
        {p.kind === 'over' && <End />}
      </div>}
      {canTakeBack && !onField && !review && !rolling.value && <button class="quiet" onClick={takeBack}>Choose a different action</button>}
    </section>
  );
}

function Choose({ p, no }: { p: Of<'choose'>; no: number }) {
  const rolled = p.options.filter(o => o.odds && !o.disabled), { state } = now.value!;
  return <><p class="ask">{p.text}</p><div class="buttons">{p.options.filter(o => o.id !== 'hand').map(o => {
    const weigh = (show: boolean) => { if (o.odds) weighing.value = { id: o.id, show }; };
    return <button disabled={!!o.disabled} title={o.disabled} aria-describedby={o.odds && !o.disabled ? `odds-${o.id}` : undefined}
      onFocus={() => weigh(false)} onBlur={() => { weighing.value = null; }} onPointerEnter={() => weigh(true)} onPointerLeave={() => { weighing.value = null; }}
      onClick={e => act(no, o.id, e)}>{o.label}{o.disabled && <small> {o.disabled}</small>}</button>;
  })}</div>
    {rolled.length > 0 && <div class="outlook"><p class={weighing.value ? 'hint' : 'hint on'}>Point at a choice to see what it can lead to.</p>{rolled.map(o => <p id={`odds-${o.id}`} class={weighing.value?.id === o.id ? 'on' : ''}>
      <strong>{o.label}</strong>, on one die: {outlook(state, o.odds!).map((x, i) => <>{i > 0 && ', '}<b>{x.chance}</b> {x.text}</>)}.</p>)}</div>}
    {p.options.some(o => o.id === 'hand') && <button class="quiet hand" onClick={e => act(no, 'hand', e)}>Fix something by hand</button>}</>;
}

/** Before the story starts, say which part of the character is fixed, and what it comes to in the end. */
function SettingUp({ p }: { p: Of<'roll'> }) {
  const { state: s } = now.value!, [you] = s.party, start = s.log.every(l => l.section !== 'e001');
  if (!start) return null;
  if (p.sectionId === 'e001') return <p>You are Cal Arath: combat skill {you.skill}, endurance {you.endurance}, wit & wiles {s.witsBase}, {you.gold} gold.</p>;
  return p.sectionId === 'r202' ? <p>Every Cal Arath has combat skill {you.skill} and endurance {you.endurance}. You roll for wit & wiles and for gold.</p> : null;
}

function Roll({ p, no }: { p: Of<'roll'>; no: number }) {
  const at = spot(p.sectionId, p.purpose, now.value!.state, undefined, p.line), dice = p.dice > 1 ? 'dice pick' : 'die picks';
  const hint = !at || p.sectionId === 'r220' ? null : at.need !== undefined ? 'The number to reach is marked in the table.' : at.row !== undefined ? `Your row is marked in the table. The ${dice} the column.`
    : at.col !== undefined ? `Your column is marked in the table. The ${dice} the row.` : `The ${dice} the row in the table.`;
  return <><SettingUp p={p} /><p class="ask">{p.purpose}</p>
    {hint && <p class="mods">{hint}</p>}
    {p.mods.length > 0 && <p class="mods">{p.mods.map(m => `${m.value > 0 ? '+' : '−'}${Math.abs(m.value)} ${m.label}`).join(', ')}</p>}
    <div class="buttons throw"><Dice count={p.dice} tumbling={rolling.value} /><button class="main" aria-disabled={rolling.value} onClick={e => throwDice(no, e)}>Roll {['one die', 'two dice', 'three dice'][p.dice - 1]}</button></div></>;
}

function Amount({ p, no }: { p: Of<'amount'>; no: number }) {
  const [n, setN] = useState(p.suggested ?? p.min), ok = Number.isInteger(n) && n >= p.min && n <= p.max;
  return <form onSubmit={e => { e.preventDefault(); if (ok) act(no, n, e); }}><p class="ask">{p.text}</p>
    <div class="buttons"><input class="main" type="number" aria-label={`From ${p.min} to ${p.max}`} min={p.min} max={p.max} value={n} onInput={e => setN(e.currentTarget.valueAsNumber)} />
      <button type="button" onClick={() => setN(p.min)}>{p.min === 0 ? 'None' : p.min}</button><button type="button" onClick={() => setN(p.max)}>Most ({p.max})</button><button disabled={!ok}>OK</button></div></form>;
}

const WAY = { N: 'North', NE: 'Northeast', SE: 'Southeast', S: 'South', SW: 'Southwest', NW: 'Northwest' };
/** Carried off by magic: too many places for a list, so point at the map or type the hex. */
function Anywhere({ p, no }: { p: Of<'hex'>; no: number }) {
  const [typed, setTyped] = useState(''), to = p.hexes.find(h => h.id === (typed || target.value));
  return <form onSubmit={e => { e.preventDefault(); if (to) act(no, to.id, e); }}><p class="ask">{p.text} Pick a hex on the map, or type its number.</p>
    <div class="buttons"><input class="main" aria-label="Hex number" inputMode="numeric" maxLength={4} size={5} value={typed || (target.value ?? '')}
      onInput={e => { setTyped(e.currentTarget.value); target.value = p.hexes.some(h => h.id === e.currentTarget.value) ? e.currentTarget.value : null; }} onFocus={() => setTyped('')} />
      <button disabled={!to}>{to ? `Go to ${to.id} ${hexInfo(to.id).name ?? hexInfo(to.id).terrain}` : 'Go'}</button>
      {p.canStop && <button type="button" onClick={e => act(no, 'stop', e)}>Stay here</button>}</div></form>;
}
function Travel({ p, no, from }: { p: Of<'hex'>; no: number; from: string }) {
  return <><p class="ask">{p.text} Choose here or on the map.</p>
    <div class="buttons way">{p.hexes.map(h => {
      const { terrain, name } = hexInfo(h.id);
      return <button data-testid="destination" data-hex={h.id} class={target.value === h.id ? 'picked' : ''} onFocus={() => { target.value = h.id; }} onClick={e => act(no, h.id, e)}>
        <strong>{WAY[dirBetween(from, h.id)!]}</strong> {h.id} {name ? `${name}, ` : ''}{terrain}{h.note ? `, ${h.note}` : ''}<small>{h.lost === null ? (h.note === 'across the river' ? 'Lost 8+ at the river, then a road' : 'Road: never lost') : `Lost ${h.lost}+${h.note === 'across the river' ? ' (and 8+ at the river)' : ''}`}, Event {h.event}+</small></button>;
    })}{p.canStop && <button onClick={e => act(no, 'stop', e)}>Stop here for today</button>}</div></>;
}

/** The end, over the whole screen: a skull when all is lost, the crown when the kingdom is won back. */
export function Finale() {
  const { state } = now.value!, r = state.result!, box = useRef<HTMLDialogElement>(null), left = 70 - state.day;
  useLayoutEffect(() => box.current!.showModal(), []);
  return (
    <dialog class={r.won ? 'doom glory' : 'doom'} ref={box} aria-labelledby="doom" onCancel={e => { e.preventDefault(); mourned.value = true; }}>
      {r.won && <span class="rays" aria-hidden="true" />}
      <img src={r.won ? 'minis/crown.webp' : 'minis/skull.webp'} alt={r.won ? 'The crown of the Northlands, on a heap of gold' : 'A skull'} />
      <div class="epitaph"><h2 id="doom">{r.won ? 'You have won' : 'You have lost'}</h2><p>{r.reason}</p>
        {r.won && <p>It took you {state.day} day{state.day === 1 ? '' : 's'}{left > 0 ? `, with ${left} to spare` : ''}.</p>}
        <NewGame /><button class="quiet" onClick={() => { mourned.value = true; }}>Look at the table</button></div>
    </dialog>
  );
}
function End() {
  if (ended.value) return null;
  const { state } = now.value!, r = state.result!;
  return <div class="end"><h2>{r.won ? 'You have won' : 'You have lost'}</h2><p>{r.reason}</p><p>Your quest ended in {calendar(state.day).toLowerCase()}, after {state.day} day{state.day === 1 ? '' : 's'}. The whole story is under Journey.</p><NewGame /></div>;
}
