import { hexInfo } from '../engine/board.ts';
import { allMounts, capacity, effectiveSkill, isSerious, isUnconscious, load, mountedIds, partySpeed, prince, wits } from '../engine/party.ts';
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

export function Status() {
  const { state: s } = now.value!, p = prince(s), over = load(s) > capacity(s) && partySpeed(s) === 1;
  return (
    <dl class="status" aria-label="Status">
      <div><dt>{calendar(s.day)}</dt><dd>of 10 weeks</dd></div>
      <div><dt>Gold</dt><dd>{p.gold}</dd></div>
      <div><dt>Food</dt><dd>{s.food}</dd></div>
      <div><dt>Wounds</dt><dd>{p.wounds} of {p.endurance}</dd></div>
      <div><dt>Wit &amp; wiles</dt><dd>{wits(s)}</dd></div>
      <div><dt>Party</dt><dd>{s.party.length}</dd></div>
      <div><dt>Mounts</dt><dd>{allMounts(s).length}</dd></div>
      <div class={over ? 'warn' : ''}><dt>Loads</dt><dd>{load(s)} of {capacity(s)}{over && ' (too many)'}</dd></div>
      {caravan(s) !== undefined && <div><dt>Hex</dt><dd>{s.hex} {hexInfo(s.hex).name ?? (hiddenAt(s) ? sections[hiddenAt(s)!.id].title : hexInfo(s.hex).terrain)}</dd></div>}
    </dl>
  );
}

export function PartySheet() {
  const { state: s } = now.value!, riding = mountedIds(s);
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
      <p>{allMounts(s).length === 0 ? 'You have no mounts.' : `Mounts: ${allMounts(s).map(m => m.kind + (m.starvedDays ? ` (hungry ${m.starvedDays})` : '')).join(', ')}.`} You travel {partySpeed(s) === 2 ? 'up to two hexes' : 'one hex'} a day.</p>
      <h3>Possessions</h3>
      {s.possessions.length ? <ul>{s.possessions.map(i => <li>{sections[i] ? <button class="ref" onClick={() => { open(i); }}>{itemName(i)}</button> : itemName(i)}</li>)}</ul> : <p>None.</p>}
    </article>
  );
}
