// Plays random legal choices and checks the state after every one. Usage: npm run autoplay -- <games> [first seed]
import { allHexes } from '../src/engine/board.ts';
import { playGame } from '../src/engine/day.ts';
import { Game, type Root, type Save } from '../src/engine/game.ts';
import { capacity, load, partySpeed } from '../src/engine/party.ts';
import { seededRng } from '../src/engine/rng.ts';
import type { Answer, GameState, ManualEdit, Prompt } from '../src/engine/types.ts';

/** Choices that keep a party alive, so that long games are tested too. */
const CAREFUL = ['pass', 'eat', 'double', 'share', 'mix', 'buy', 'pay', 'rooms', 'stables', 'halt', 'walk', 'escape', 'evade', 'ride', 'cross', 'run', 'no', 'yes', 'prince'];

function answer(p: Prompt, next: () => number, s: Readonly<GameState>, careful: boolean): Answer {
  const pick = <T>(xs: T[]) => xs[Math.floor(next() * xs.length)];
  switch (p.kind) {
    // The by-hand panel in the morning leads nowhere without a player.
    case 'choose': {
      const open = p.options.filter(o => !o.disabled && o.id !== 'hand').map(o => o.id);
      if (careful && next() < 0.9) {
        if (open.includes('rest') && s.party[0].wounds > s.party[0].poison + 1) return 'rest';
        const good = CAREFUL.find(id => open.includes(id));
        if (good) return good;
      }
      return pick(open);
    }
    case 'roll': return null;
    case 'hex': return pick([...p.hexes.map(h => h.id), ...(p.canStop ? ['stop'] : [])]);
    case 'amount': return next() < 0.3 ? p.min : next() < 0.3 ? p.max : p.min + Math.floor(next() * (p.max - p.min + 1));
    case 'match': return p.canEscape && next() < (careful ? 0.7 : 0.2) ? 'escape' : p.suggested;
    case 'manual':
      // Sometimes a reward, so that rich and crowded parties are tested.
      return next() < 0.6 ? {} : pick<ManualEdit>([{ gold: 60 }, { food: 12 }, { addMounts: 2 }, { possessionsAdd: ['e180'] }, { wounds: { prince: 1 } }, { endDay: true },
        { add: [{ name: 'Guide', kind: 'guide', skill: 3, endurance: 4, wage: 1 }, { name: 'Witch', kind: 'witch', skill: 2, endurance: 3, mounted: true }] },
        { fight: { name: 'Boar', count: 2, skill: 3, endurance: 3, wealth: 1, start: 'weFirst' } }]);
    case 'over': throw new Error('the game has ended');
  }
}

function problems(s: Readonly<GameState>, p: Prompt): string[] {
  const out: string[] = [], whole = (n: number) => Number.isInteger(n) && n >= 0;
  if (!(s.day >= 1 && s.day <= 70)) out.push(`day ${s.day}`);
  if (!whole(s.food)) out.push(`food ${s.food}`);
  for (const c of s.party) {
    if (!whole(c.gold)) out.push(`${c.name} has ${c.gold} gold`);
    if (!whole(c.wounds) || c.poison > c.wounds) out.push(`${c.name} has ${c.wounds} wounds, ${c.poison} poison`);
    if (c.wounds >= c.endurance && p.kind !== 'over' && p.kind !== 'roll') out.push(`${c.name} is dead but in the party`);
  }
  if (new Set(s.party.map(c => c.id)).size !== s.party.length) out.push('someone is in the party twice');
  if (!allHexes.includes(s.hex)) out.push(`hex ${s.hex}`);
  if (p.kind === 'hex' && load(s) > capacity(s) && partySpeed(s) === 1) out.push(`load ${load(s)} over ${capacity(s)}`);
  if (p.kind === 'hex' && !p.hexes.length) out.push('nowhere to go');
  if (p.kind === 'choose' && p.options.every(o => o.disabled)) out.push('no choice is possible');
  if (p.kind === 'amount' && !(p.max > p.min)) out.push('pointless amount');
  return out;
}

export function autoplay(seed: number, maxAnswers = 20_000, root: Root = playGame): { save: Save; result: GameState['result']; state: Readonly<GameState>; sectionsSeen: string[] } {
  const rng = seededRng(seed ^ 0x5bd1e995), game = Game.start(seed, {}, root), seen = new Set<string>();
  for (let n = 0; game.prompt.kind !== 'over' && n < maxAnswers; n++) {
    seen.add(game.prompt.sectionId);
    game.state.trail.forEach(s => seen.add(s));
    game.answer(game.promptNo, answer(game.prompt, rng.next, game.state, seed % 2 === 0));
    const bad = problems(game.state, game.prompt);
    if (bad.length) throw new Error(`seed ${seed}, answer ${n}, ${game.prompt.kind} ${game.prompt.sectionId}: ${bad.join('; ')}\n${game.state.log.slice(-8).map(l => l.text).join('\n')}`);
  }
  return { save: game.save(), result: game.state.result, state: game.state, sectionsSeen: [...seen] };
}

if (import.meta.main) {
  const games = +(process.argv[2] ?? 1000), first = +(process.argv[3] ?? 1);
  let won = 0, failed = 0, days = 0;
  for (let seed = first; seed < first + games; seed++) {
    try {
      const { result, state } = autoplay(seed);
      if (!result) throw new Error(`seed ${seed} never ends`);
      if (result.won) won++;
      days += state.day;
    } catch (e) { failed++; if (failed <= 10) console.error(String(e instanceof Error ? (e.cause ?? e) : e), `(seed ${seed})`); }
  }
  console.log(`${games} games, ${won} won, ${(days / games).toFixed(1)} days on average, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
}
