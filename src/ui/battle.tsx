import { signal } from '@preact/signals';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { hexCenter } from '../engine/board.ts';
import { invalidMatch } from '../engine/game.ts';
import { effectiveSkill, isDead, isUp } from '../engine/party.ts';
import type { Character, LogEntry, Prompt } from '../engine/types.ts';
import { aim } from './aim.ts';
import { figureOf, stature } from './figures.ts';
import { condition, Pips } from './party.tsx';
import { PromptPanel } from './prompt.tsx';
import { act, battle, battleShut, happened, now } from './store.ts';

/** How much larger than life the map lies under the figures. */
const ZOOM = 2.4;
const within = (n: number, a: number, b: number) => Math.min(Math.max(n, a), b);
/** As tall as `n` figures can be on their part of the field, which is `width` percent of it. */
function room(cs: Character[], width: number) {
  const n = cs.length, rows = n <= 3 ? 1 : n <= 8 ? 2 : n <= 18 ? 3 : 4, tallest = Math.max(...cs.map(stature));
  return `max(4.5rem, min(${(94 / rows / tallest).toFixed(2)}cqh - ${(4 / tallest).toFixed(2)}rem, ${(width / Math.ceil(n / rows) / .84 / tallest).toFixed(2)}cqw))`;
}
type Match = Extract<Prompt, { kind: 'match' }>;

/** Who faces whom, as chosen at this prompt, and which of yours is choosing. */
const aims = signal<{ p: Match; who: string; m: Record<string, string> } | null>(null);
const aimsAt = (p: Match) => (aims.value?.p === p ? aims.value : { p, who: p.ours[0].id, m: p.suggested });

/** A glow around a figure, but not around the shadow it throws, which is half transparent. */
const Glows = () => <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">{[['hover', '#fff'], ['risk', '#ff4a3a'], ['next', '#b77bf5']].map(([id, colour]) => (
  <filter id={`glow-${id}`} x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feComponentTransfer in="SourceAlpha" result="solid"><feFuncA type="linear" slope="12" intercept="-10" /></feComponentTransfer>
    <feMorphology in="solid" operator="dilate" radius="2" /><feGaussianBlur stdDeviation="4" /><feComponentTransfer result="wide"><feFuncA type="linear" slope="1.7" /></feComponentTransfer>
    <feFlood flood-color={colour} /><feComposite in2="wide" operator="in" result="glow" />
    <feMerge><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
  </filter>))}</svg>;

/** The last blow, read from the journey: who struck whom, and what came of it. */
export function lastBlow(log: LogEntry[]): { by: string; at: string; wounds: number } | null {
  const i = log.findLastIndex(l => l.roll && / strikes at /.test(l.text));
  if (i < 0) return null;
  const [by, at] = log[i].text.split(' strikes at ');
  return { by, at, wounds: +(log.slice(i + 1).find(l => / takes \d+ .*wounds?\./.test(l.text))?.text.match(/ takes (\d+) /)?.[1] ?? 0) };
}

function Figure({ c, hurt, ours, size, mark, blow, onPick, picked, say }: { c: Character; hurt: number; ours: boolean; size: string; mark: string; blow: { hit: boolean; wounds: number } | null; onPick?: () => void; picked?: boolean; say?: string }) {
  const dead = isDead(c), state = condition(c), no = now.value!.promptNo;
  const inside = <>
    <img key={blow ? no : 'still'} class={blow ? (blow.hit ? 'struck' : 'strikes') : ''} src={figureOf(c, ours)} alt="" draggable={false} />
    {blow?.hit && <span key={'b' + no} class={blow.wounds ? 'blow' : 'blow miss'}>{blow.wounds ? `−${blow.wounds}` : 'Miss'}</span>}
    <span class="who"><b>{c.name}</b>{dead ? <span>dead</span> : <><Pips c={{ endurance: c.endurance, wounds: hurt }} /><span>Combat {effectiveSkill(c)}{state && `, ${state}`}</span></>}</span>
  </>;
  const cls = `figure-at ${ours ? 'ours' : 'theirs'} ${mark}${dead ? ' fallen' : !isUp(c) ? ' down' : ''}`;
  const style = { '--size': `calc(${size} * ${stature(c)})` }, about = `${c.name}, combat ${effectiveSkill(c)}, ${dead ? 'dead' : `${hurt} of ${c.endurance} wounds`}`;
  return onPick ? <button class={cls} style={style} aria-pressed={!!picked} aria-label={`${say} ${about}`} data-id={c.id} onClick={onPick}>{inside}</button> : <div class={cls} style={style} role="img" aria-label={about} data-id={c.id}>{inside}</div>;
}

/** The fight on the table: your figures against theirs. Click an enemy to strike at them. */
export function Battle() {
  const { state, prompt: p } = now.value!, { ours, foes, done } = battle.value!;
  const match = p.kind === 'match' && !done ? p : null, at = match && aimsAt(match);
  const next = !done && p.kind === 'roll' && / strikes at /.test(p.purpose) ? p.purpose.split(' strikes at ') : null, blow = lastBlow(happened.value);
  const [hx, hy] = hexCenter(state.hex), x = within(hx, 640, 2340), y = within(hy, 330, 3000), mine = room(ours, 42), others = room(foes, 53);
  const box = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => box.current!.showModal(), []);
  /** A blow shows at once, though by the rules it counts only when everyone on that side has struck (r220). */
  const hurt = (c: Character) => Math.min(c.endurance, c.wounds + (done ? [] : battle.value!.hits ?? []).reduce((n, h) => n + (h.at === c ? h.n : 0), 0));
  const side = (cs: Character[], ofMine: boolean) => <div class={`rank ${ofMine ? 'ours' : 'theirs'}`} data-testid={ofMine ? 'our-side' : 'their-side'}>{cs.map(c => {
    const here = match && !isDead(c) && (ofMine ? match.ours : match.theirs).some(o => o.id === c.id), chosen = !!at && here && (ofMine ? at.who === c.id && match!.ours.length > 1 : at.m[at.who] === c.id);
    const mark = next ? (c.name === next[0] ? 'up-next' : c.name === next[1] ? 'at-risk' : '') : chosen ? (ofMine ? 'up-next' : 'at-risk') : '';
    const pick = !here || (ofMine && match!.ours.length < 2) ? undefined : () => { aims.value = ofMine ? { ...at!, who: c.id } : { ...at!, m: aim(match!, at!.m, at!.who, c.id) }; };
    const size = ofMine ? `min(${mine}, 1.6 * ${others})` : `min(${others}, 1.6 * ${mine})`;
    const struck = !blow || match ? null : c.name === blow.at ? { hit: true, wounds: blow.wounds } : c.name === blow.by ? { hit: false, wounds: 0 } : null;
    return <Figure key={c.id} c={c} hurt={hurt(c)} ours={ofMine} size={size} mark={mark} picked={!!chosen} onPick={pick} say={ofMine ? 'Choose for' : 'Strike at'} blow={struck} />;
  })}</div>;
  return (
    <dialog class="battle-over" ref={box} aria-label="The fight" onCancel={e => { e.preventDefault(); battleShut.value = true; }}>
      <Glows />
      <div class="battle">
        <header><h2>{done ? 'The fight is over' : 'Combat'}</h2><button class="quiet" onClick={() => { battleShut.value = true; }}>Show the booklet</button></header>
        <div class="field">
          <div class="tabletop"><div class="board"><img src="map.webp" alt="" style={{ left: `${-x * ZOOM}px`, top: `${-y * ZOOM}px`, width: `${2720 * ZOOM}px` }} /></div></div>
          {side(ours, true)}{side(foes, false)}
        </div>
        <PromptPanel battle />
      </div>
    </dialog>
  );
}

export function BattleChoice({ p, no }: { p: Match; no: number }) {
  const { who, m } = aimsAt(p), wrong = invalidMatch(p, m), name = (id: string) => [...p.ours, ...p.theirs].find(c => c.id === id)!.name, foes = p.theirs.length > 1;
  return <>
    <p class="ask">{p.ours.length > 1 ? `${name(who)} will strike at ${name(m[who])}. Click one of yours, and then ${foes ? 'an enemy' : 'the enemy'}, to change it.` : foes ? `You will strike at ${name(m[who])}. Click an enemy to choose another.` : `You face ${name(m[who])}.`}</p>
    <div class="buttons">
      <button class="main" disabled={!!wrong} onClick={e => act(no, m, e)}>Fight</button>
      <button disabled={!p.canEscape} onClick={e => act(no, 'escape', e)}>Flee {p.canEscape ? <small>4 or more on one die</small> : <small>not possible now</small>}</button>
    </div></>;
}
