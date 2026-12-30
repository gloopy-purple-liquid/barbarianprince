import { expect, test } from 'vitest';
import { riverBetween, roadBetween, neighbors, hexInfo } from '../../src/engine/board.ts';
import { escape, follow, hide, travelAction } from '../../src/engine/travel.ts';
import type { Prompt } from '../../src/engine/types.ts';
import { mk, mkCtx, run } from './script.ts';

const horse = (id: string) => ({ id, kind: 'horse' as const, starvedDays: 0 });
const purposes = (ps: Prompt[]) => ps.flatMap(p => (p.kind === 'roll' ? [p.purpose.split(':')[0]] : []));
const hexesOf = (p: Prompt) => (p as Extract<Prompt, { kind: 'hex' }>).hexes;

// 0704 countryside; pick neighbours from the board so the tests do not depend on where rivers are.
const dry = (from: string) => neighbors(from).find(n => !riverBetween(from, n) && !roadBetween(from, n))!;

test('getting lost keeps you in the hex, checks the event of the hex you aimed for, and ends the move', () => {
  const c = mkCtx([4, 5, 1, 1]);
  const to = dry('0704');
  const r = run(c, travelAction(c), [to]);
  expect(purposes(r.prompts)).toEqual(['Lost? 9 or more', expect.stringMatching(/^Travel event/)]);
  expect(c.s.hex).toBe('0704');
});

test('not lost: you move, and the hex is remembered', () => {
  const c = mkCtx([4, 4, 1, 1]);
  const to = dry('0704');
  run(c, travelAction(c), [to]);
  expect(c.s.hex).toBe(to);
  expect(c.s.hexMemory[to].visited).toBe(true);
});

test('a guide gives -1, and may desert when you get lost anyway', () => {
  const c = mkCtx([4, 5, 1, 1]);
  c.s.party.push(mk({ id: 'g', guide: true }));
  run(c, travelAction(c), [dry('0704')]);
  expect(c.s.hex).not.toBe('0704');
  const d = mkCtx([5, 5, 4, 1, 1]);
  d.s.party.push(mk({ id: 'g', guide: true }));
  run(d, travelAction(d), [dry('0704')]);
  expect(d.s.hex).toBe('0704');
  expect(d.s.party).toHaveLength(1);
});

test('on a road you cannot get lost; the terrain is checked only when nothing happens on the road', () => {
  const c = mkCtx([1, 1, 1, 1], { hex: '1318' });
  const r = run(c, travelAction(c), ['1319']);
  expect(purposes(r.prompts)).toEqual(['Road event', 'Travel event in ' + hexInfo('1319').terrain]);
  expect(c.s.hex).toBe('1319'); // also a bridge: no river rolls
});

test('crossing a river: lost, river event, lost again, terrain event', () => {
  const c = mkCtx([1, 1, 1, 1, 1, 1, 1, 1], { hex: '1017' });
  const r = run(c, travelAction(c), ['1117']);
  expect(purposes(r.prompts)).toEqual(['Lost crossing the river? 8 or more', 'River event', expect.stringMatching(/^Lost\?/), expect.stringMatching(/^Travel event/)]);
  expect(c.s.hex).toBe('1117');
});

test('lost at the river: no event at all', () => {
  const c = mkCtx([4, 4], { hex: '1017' });
  run(c, travelAction(c), ['1117']);
  expect([c.s.hex, c.s.acrossRiver]).toEqual(['1017', null]);
});

test('lost after crossing: tomorrow the far bank is open without a river roll (r205d)', () => {
  const c = mkCtx([1, 1, 1, 1, 6, 6, 1, 1], { hex: '1017' });
  run(c, travelAction(c), ['1118']);
  expect(c.s.hex).toBe('1017');
  expect([...c.s.acrossRiver!].sort()).toEqual(['1016', '1117', '1118']);
  c.left.push(1, 1, 1, 1);
  const r = run(c, travelAction(c), ['1117']);
  expect(purposes(r.prompts)[0]).toMatch(/^Lost\?/);
  expect([c.s.hex, c.s.acrossRiver]).toEqual(['1117', null]);
});

test('a mounted party may go on, a walking one may not', () => {
  const c = mkCtx([1, 1, 1, 1]);
  c.s.party[0].mount = horse('a');
  const to = dry('0704');
  const r = run(c, travelAction(c), [to, 'stop']);
  expect(r.prompts.filter(p => p.kind === 'hex')).toHaveLength(2);
  expect(hexesOf(r.prompts[0]).length).toBe(neighbors('0704').length);
});

test('an event that takes the day stops the move', () => {
  const c = mkCtx([1, 1, 6, 6, 2, 4]); // event 12 in the forest: r241, then the farm (e009)
  c.s.party[0].mount = horse('a');
  const r = run(c, travelAction(c), ['0705', 'detour']);
  expect(r.prompts.filter(p => p.kind === 'hex')).toHaveLength(1);
});

test('escape: rivers and the map edge are rolled again, without fuss after the first', () => {
  const c = mkCtx([1, 2, 3, 4, 5], { hex: '1401' }); // only SW is open
  const r = run(c, escape(c));
  expect(r.value).toBe('dayOver');
  expect(c.s.hex).toBe('1302');
  expect(r.prompts.map(p => p.kind === 'roll' && p.bookkeeping)).toEqual([false, true, true, true, true]);
  expect(c.s.hexMemory['1401'].escaped).toBe(true);
  expect(c.s.today.escaped).toBe(true);
});

test('entering a settlement, escapees slip away', () => {
  const c = mkCtx([1, 1, 1, 1], { hex: '0102' });
  c.s.party.push(mk({ terms: { type: 'escapee', leavesAtSettlement: true } }));
  if (riverBetween('0102', '0101')) c.left.push(1, 1, 1, 1);
  run(c, travelAction(c), ['0101']);
  expect(c.s.party).toHaveLength(1);
});

test('hiding ends the day where you are', () => {
  const c = mkCtx();
  expect(run(c, hide(c)).value).toBe('dayOver');
  expect([c.s.hex, c.s.today.hiding]).toEqual(['0704', true]);
});

test('following moves you without an escape', () => {
  const c = mkCtx([4]);
  if (riverBetween('0704', '0705')) throw new Error('pick another hex');
  run(c, follow(c, 'e052'));
  expect([c.s.hex, c.s.today.escaped]).toEqual(['0705', false]);
});

test('nobody can carry an unconscious prince: the party stays put (found by autoplay, seed 8634)', () => {
  const c = mkCtx();
  c.s.party[0].wounds = 8;
  expect(run(c, travelAction(c), []).prompts.filter(p => p.kind === 'hex')).toEqual([]);
  c.s.party.push(mk()); // one man carries 10, the prince weighs 20
  c.s.party[0].gold = 0;
  expect(run(c, travelAction(c)).prompts).toEqual([]);
});

test('a starving follower leaves their gold behind, and the party goes on (found by autoplay, seed 18955)', () => {
  const c = mkCtx([1, 1, 1, 1]);
  c.s.party[0].gold = 0; c.s.party[0].starvedDays = 5;
  c.s.party.push(mk({ gold: 1, starvedDays: 5 }));
  run(c, travelAction(c), [p => (p as { options: { id: string }[] }).options[0].id, dry('0704')]);
  expect(c.s.hex).not.toBe('0704');
});

test('leaving someone behind may cost you the friend who carried you (found by autoplay, seed 84751)', () => {
  const c = mkCtx();
  c.s.party[0].wounds = 8; c.s.party[0].gold = 0;
  c.s.party.push(mk({ terms: { type: 'share', fickle: true } }), mk(), mk({ id: 'down', wounds: 3 }));
  const r = run(c, travelAction(c), ['leave:down']);
  expect(r.prompts.filter(p => p.kind === 'hex')).toEqual([]);
});
