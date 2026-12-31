import { hexInfo } from '../engine/board.ts';
import { desertsAt, inTown, mealDue, price, rations, rooms } from '../engine/evening.ts';
import { allMounts, followers, prince, trueLove } from '../engine/party.ts';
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
  const people = rations(s) * (dry ? 2 : 1), meal = mealDue(s);
  if (s.today.guest) return <div class="evening" aria-label="Tonight"><strong>Tonight</strong> you are a guest: food, rooms and stables cost you nothing.</div>;
  const rows: [string, string][] = [];
  if (meal) rows.push(['Meals', town ? `${cheap(people)} gold, or ${people} food` : `${people} food`]);
  if (!s.today.mealOver) {
    if (mounts && !s.today.mountsServed) rows.push(['Mounts', town ? `${cheap(mounts)} gold, or ${mounts * 2} food` : tables.travel[terrain].fodder ? 'they graze' : `${mounts * (dry ? 4 : 2)} food`]);
    if (wage) rows.push(['Wages', `${wage} gold`]);
  }
  if (town) rows.push(['Rooms', `${cheap(rooms(s))} gold`], ...(mounts ? [['Stables', `${cheap(mounts)} gold`] as [string, string]] : []));
  // Your true love and porter slaves never leave over this, and slave girls only over food (r228, e163).
  const free = followers(s).filter(c => c !== trueLove(s) && c.terms.type !== 'slave').length, unsure = free + (meal ? followers(s).filter(c => c.charm).length : 0), each = chance(at);
  const lacking = [...(meal && s.food < people && (!town || cheap(people - s.food) > prince(s).gold) ? ['a full meal'] : []), ...(town && cheap(rooms(s)) > prince(s).gold ? ['rooms'] : [])];
  const risk = unsure > 0 && !s.today.loyal && `${unsure === 1 ? 'A' : 'Any'} follower who goes without food${town && free ? ' or a room' : ''} deserts on ${at} or more with two dice (${each}%${unsure > 1 ? `; ${Math.round(100 * (1 - (1 - each / 100) ** unsure))}% that you lose someone` : ''}).`;
  return (
    <div class="evening" aria-label="Tonight">
      <strong>Tonight</strong> you have {prince(s).gold} gold and {s.food} food.
      <dl>{rows.map(([k, v]) => <div><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {town && s.hexMemory[s.hex]?.halfPrice && <small>Half price: the whole bill is halved, so together these can cost less than shown.</small>}
      {risk && <p class={lacking.length ? 'risk now' : 'risk'}>{lacking.length > 0 && <strong>You cannot afford {lacking.join(' or ')} tonight. </strong>}{risk}</p>}
    </div>
  );
}
