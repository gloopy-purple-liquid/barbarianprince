import { hexInfo } from '../engine/board.ts';
import { allMounted, allMounts, anyMount, capacity, effectiveSkill, goods, isSerious, isUnconscious, load, mountedIds, partySpeed, prince, ridingCapacity, wits } from '../engine/party.ts';
import { itemName, sections } from '../engine/sections.ts';
import type { Character } from '../engine/types.ts';
import { now, open } from './store.ts';
import { caravan } from './opening.ts';
import { hiddenAt } from '../engine/places.ts';

export const calendar = (day: number) => `Week ${Math.ceil(day / 7)}, day ${((day - 1) % 7) + 1}`;

export function condition(c: Character): string {
  return [isUnconscious(c) ? 'unconscious' : isSerious(c) && c.wounds > 0 ? 'badly wounded' : '', c.poison ? `${c.poison} poison` : '', c.starvedDays ? `hungry ${c.starvedDays}` : '', c.caughtCold ? 'cold' : ''].filter(Boolean).join(', ');
}
const terms = (c: Character) => ({ prince: '', free: 'follows freely', wage: `${c.terms.wage} gold a day`, share: 'wants a share', escapee: 'leaves at a settlement', slave: 'slave' })[c.terms.type];

export function Status({ onParty }: { onParty: () => void }) {
  const { state: s } = now.value!, p = prince(s), over = load(s) > capacity(s) && partySpeed(s) === 1;
  return (
    <dl class="status" aria-label="Status">
      <div><dt>{calendar(s.day)}</dt><dd>of 10 weeks</dd></div>
      <div><dt>Gold</dt><dd>{p.gold}</dd></div>
      <div><dt>Food</dt><dd>{s.food}</dd></div>
      <div><dt>Wounds</dt><dd>{p.wounds} of {p.endurance}</dd></div>
      <div><dt>Wit &amp; wiles</dt><dd>{wits(s)}</dd></div>
      <div><dt><button onClick={onParty}>Party</button></dt><dd>{s.party.length}</dd></div>
      <div><dt><button onClick={onParty}>Mounts</button></dt><dd>{allMounts(s).length}</dd></div>
      <div class={over ? 'warn' : ''}><dt>Loads</dt><dd>{load(s)} of {capacity(s)}{over && ' (too many)'}</dd></div>
      {caravan(s) !== undefined && <div><dt>Hex</dt><dd>{s.hex} {hexInfo(s.hex).name ?? (hiddenAt(s) ? sections[hiddenAt(s)!.id].title : hexInfo(s.hex).terrain)}</dd></div>}
    </dl>
  );
}

const Ref = ({ id }: { id: string }) => <button class="ref" onClick={() => open(id)}>{id}</button>;

export function PartySheet() {
  const { state: s } = now.value!, riding = mountedIds(s), fast = partySpeed(s) === 2, most = ridingCapacity(s);
  return (
    <article>
      <h2>Your party</h2>
      <div class="table"><table>
        <thead><tr><th>Name</th><th>Combat</th><th>Wounds</th><th>Gold</th><th>Terms</th><th>Notes</th></tr></thead>
        <tbody>{s.party.map(c => (
          <tr><td>{c.name}</td><td>{effectiveSkill(c)}</td><td>{c.wounds} of {c.endurance}</td><td>{c.gold}</td><td>{terms(c)}</td>
            <td>{[condition(c), riding.includes(c.id) ? 'mounted' : 'on foot', c.guide ? 'guide' : '', c.love ? 'true love' : '', ...(c.items ?? []).map(itemName)].filter(Boolean).join(', ')}</td></tr>))}
        </tbody>
      </table></div>
      <p>{allMounts(s).length === 0 ? 'You have no mounts.' : `Mounts: ${allMounts(s).map(m => m.kind + (m.starvedDays ? ` (hungry ${m.starvedDays})` : '')).join(', ')}.`} You travel {fast ? 'up to two hexes' : 'one hex'} a day{allMounted(s) && anyMount(s) && !fast && most !== null ? `, because you carry too much to ride: ${goods(s)} loads, and ${most} is the most` : ''}.</p>
      {allMounts(s).length > 0 && <>
        <h3>What a mount does</h3>
        <ul>
          <li>Speed: when everyone rides, you may travel two hexes a day instead of one. <Ref id="r204" /></li>
          <li>Loads: it carries 30 loads, or a rider and 10 loads. <Ref id="r206" /></li>
          <li>Escape: in some encounters you can ride away, or evade more easily. <Ref id="r312" /></li>
          <li>Feed: it grazes for free in farmland, countryside, forest and hills. In other country it eats 2 food a day, and in a settlement 1 gold or 2 food. <Ref id="r215" /></li>
          <li>Stable: in a settlement it needs a place for the night, at 1 gold. Without one it is stolen on a 4 or more. <Ref id="r217" /></li>
        </ul>
        <p>You take the mounts of enemies you kill, along with their gold. <Ref id="r225" /></p>
      </>}
      <h3>Possessions</h3>
      {s.possessions.length ? <ul>{s.possessions.map(i => <li>{sections[i] ? <button class="ref" onClick={() => { open(i); }}>{itemName(i)}</button> : itemName(i)}</li>)}</ul> : <p>None.</p>}
    </article>
  );
}
