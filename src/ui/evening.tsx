import { hexInfo } from '../engine/board.ts';
import { desertsAt, inTown, price, rations, rooms } from '../engine/evening.ts';
import { allMounts, followers, prince } from '../engine/party.ts';
import { tables } from '../engine/tables.ts';
import { now } from './store.ts';

/** Chance of rolling n or more with two dice. */
export function chance(n: number): number {
  let hits = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= n) hits++;
  return Math.round(hits / 36 * 100);
}

/** What tonight costs, so that each choice can be weighed against the ones still to come. */
export function Evening() {
  const { state: s } = now.value!, { terrain, oasis } = hexInfo(s.hex), town = inTown(s), dry = terrain === 'desert' && !oasis;
  const mounts = allMounts(s).length, cheap = (n: number) => price(s, n), at = desertsAt(s);
  const wage = Math.ceil(followers(s).filter(c => c.terms.type === 'wage' && (c.terms.paidThroughDay ?? 0) < s.day).reduce((n, c) => n + (c.terms.wage ?? 0), 0));
  const people = rations(s) * (dry ? 2 : 1), eaten = s.today.mealOver;
  if (s.today.guest) return <div class="evening" aria-label="Tonight"><strong>Tonight</strong> you are a guest: food, rooms and stables cost you nothing.</div>;
  const rows: [string, string][] = [];
  if (!eaten) {
    rows.push(['Meals', town ? `${cheap(people)} gold, or ${people} food` : `${people} food`]);
    if (mounts) rows.push(['Mounts', town ? `${cheap(mounts)} gold, or ${mounts * 2} food` : tables.travel[terrain].fodder ? 'they graze' : `${mounts * (dry ? 4 : 2)} food`]);
    if (wage) rows.push(['Wages', `${wage} gold`]);
  }
  if (town) rows.push(['Rooms', `${cheap(rooms(s))} gold`], ...(mounts ? [['Stables', `${cheap(mounts)} gold`] as [string, string]] : []));
  return (
    <div class="evening" aria-label="Tonight">
      <strong>Tonight</strong> you have {prince(s).gold} gold and {s.food} food.
      <dl>{rows.map(([k, v]) => <div><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {town && s.hexMemory[s.hex]?.halfPrice && <small>Half price: the whole bill is halved, so together these can cost less than shown.</small>}
      {followers(s).length > 0 && <small>A follower who goes without food or a room deserts on {at} or more with two dice ({chance(at)}%).</small>}
    </div>
  );
}
