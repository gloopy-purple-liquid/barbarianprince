import { useState } from 'preact/hooks';
import { effectiveSkill } from '../engine/party.ts';
import { invalidMatch } from '../engine/game.ts';
import type { Character, Prompt } from '../engine/types.ts';
import { condition } from './party.tsx';
import { act } from './store.ts';

type Match = Extract<Prompt, { kind: 'match' }>;

/** r220b: match up the two sides, then strike. */
export function Combat({ p, no }: { p: Match; no: number }) {
  const [targets, setTargets] = useState(p.suggested);
  const wrong = invalidMatch(p, targets), [few, many] = p.theirs.length >= p.ours.length ? [p.ours, p.theirs] : [p.theirs, p.ours];
  /** The larger side chooses whom to face; the smaller side strikes one of those facing it. */
  const set = (id: string, to: string) => {
    const next = { ...targets, [id]: to };
    for (const f of few) if (next[next[f.id]] !== f.id) next[f.id] = many.find(m => next[m.id] === f.id)?.id ?? next[f.id];
    setTargets(next);
  };
  const name = (id: string) => [...p.ours, ...p.theirs].find(c => c.id === id)?.name;
  const side = (cs: Character[], foes: Character[], title: string) => (
    <table><caption>{title}</caption>
      <thead><tr><th>Name</th><th>Combat</th><th>Wounds</th><th>Strikes at</th></tr></thead>
      <tbody>{cs.map(c => {
        const options = few.includes(c) ? foes.filter(f => targets[f.id] === c.id) : foes;
        return <tr><td>{c.name}{condition(c) && <small> {condition(c)}</small>}</td><td>{effectiveSkill(c)}</td><td>{c.wounds} of {c.endurance}</td>
          <td>{options.length > 1 ? <select aria-label={`${c.name} strikes at`} value={targets[c.id]} onChange={e => set(c.id, e.currentTarget.value)}>{options.map(f => <option value={f.id}>{f.name}</option>)}</select> : name(targets[c.id])}</td></tr>;
      })}</tbody></table>);
  return (
    <div class="combat">
      {side(p.ours, p.theirs, 'Your side')}
      {side(p.theirs, p.ours, 'Your enemies')}
      {wrong && <p role="alert">Everyone must face someone: {wrong}.</p>}
      <div class="buttons">
        <button class="main" disabled={!!wrong} onClick={e => act(no, targets, e)}>{p.canEscape ? 'Fight this round' : 'Strike'}</button>
        {p.canEscape && <button onClick={e => act(no, 'escape', e)}>Try to escape (4 or more)</button>}
      </div>
    </div>
  );
}
