import type { Ctx } from '../../src/engine/flow.ts';
import { newState } from '../../src/engine/state.ts';
import type { Answer, Character, Flow, GameState, Prompt } from '../../src/engine/types.ts';

export const mk = (c: Partial<Character> = {}): Character => ({
  id: 'x' + Math.random().toString(36).slice(2, 8), name: 'Someone', kind: 'human', skill: 4, endurance: 4, wounds: 0, poison: 0, wealth: 0,
  gold: 0, mount: null, starvedDays: 0, terms: { type: 'free' }, guide: false, ...c,
});

/** A game in progress with fixed values: wits 4, 10 gold, no food, in countryside. */
export function mkCtx(dice: number[] = [], state: Partial<GameState> = {}): Ctx & { left: number[]; s: GameState } {
  const left = [...dice];
  const s = newState();
  Object.assign(s, { witsBase: 4, hex: '0704' }, state);
  if (!state.party) s.party[0].gold = 10;
  return { s, left, rng: { die: () => { const d = left.shift(); if (d === undefined) throw new Error('script ran out of dice'); return d; } } };
}

/** The page a flow has turned to when the dice or answers run out: which section something leads to. */
export function leadsTo(ctx: Ctx & { left: number[] }, flow: Flow<unknown>, answers: Answer[] = []): string | undefined {
  try { run(ctx, flow, answers); } catch (e) { if (!/ran out/.test(String(e))) throw e; }
  return ctx.s.trail.at(-1);
}

/** Runs a flow. Rolls are acknowledged automatically; other prompts take the next answer. */
export function run<T>(ctx: Ctx & { left: number[] }, flow: Flow<T>, answers: (Answer | ((p: Prompt) => Answer))[] = []): { value: T; prompts: Prompt[] } {
  const queue = [...answers], prompts: Prompt[] = [];
  let r = flow.next(null as never);
  while (!r.done) {
    prompts.push(structuredClone(r.value));
    if (r.value.kind === 'roll') { r = flow.next(null); continue; }
    if (!queue.length) throw new Error('script ran out of answers at ' + JSON.stringify(r.value).slice(0, 400));
    const a = queue.shift()!;
    r = flow.next(typeof a === 'function' ? a(r.value) : a);
  }
  if (queue.length) throw new Error(`${queue.length} answers left over`);
  if (ctx.left.length) throw new Error(`dice left over: ${ctx.left}`);
  return { value: r.value, prompts };
}
