import { useState } from 'preact/hooks';
import { allHexes } from '../engine/board.ts';
import { invalid } from '../engine/game.ts';
import { ITEMS, itemName, sections } from '../engine/sections.ts';
import { tables } from '../engine/tables.ts';
import type { FightStart, ManualEdit, Prompt } from '../engine/types.ts';
import { act, now } from './store.ts';

const items = [...Object.keys(sections).filter(id => id >= 'e180' && id <= 'e194' && id !== 'e188'), ...Object.keys(ITEMS)];
const codes = Object.keys(tables.treasure).filter(c => /^\d+$/.test(c));

/** A section the game does not play by itself yet: read it, then enter what happened. */
export function Manual({ p, no }: { p: Extract<Prompt, { kind: 'manual' }>; no: number }) {
  const { state: s } = now.value!, morning = s.today.action === null;
  const [e, setE] = useState<ManualEdit>({}), [problem, setProblem] = useState<string | null>(null);
  const [newcomer, setNewcomer] = useState({ name: '', kind: 'human', skill: 3, endurance: 4, wage: 0, mounted: false });
  const [foe, setFoe] = useState({ name: 'Enemy', count: 1, skill: 4, endurance: 4, wealth: 0, start: 'weFirst' as FightStart });
  const set = (x: Partial<ManualEdit>) => setE({ ...e, ...x });
  const num = (label: string, value: number, on: (n: number) => void, min?: number) => <Num key={label} label={label} start={value} on={on} min={min} />;
  const submit = (extra: Partial<ManualEdit>, ev: Event) => {
    const done: ManualEdit = { ...e, ...extra, ...(newcomer.name.trim() ? { add: [{ ...newcomer, name: newcomer.name.trim(), wage: newcomer.wage || undefined }] } : {}) };
    const bad = invalid(p, done, s);
    setProblem(bad);
    if (!bad) act(no, done, ev);
  };
  const toggle = (list: string[] | undefined, id: string) => (list?.includes(id) ? list.filter(x => x !== id) : [...(list ?? []), id]);
  return (
    <div class="manual">
      <p>{morning ? 'This puts right what the game got wrong. It takes no time.' : <><strong>Play this one by hand.</strong> Follow the text above, roll the dice if it says so, and enter what happened. Leave everything empty if nothing did.</>}</p>
      <Dice />
      <div class="fields">
        {num('Gold (+ or −)', e.gold ?? 0, gold => set({ gold }))}
        {num('Food (+ or −)', e.food ?? 0, food => set({ food }))}
        {num('New mounts', e.addMounts ?? 0, addMounts => set({ addMounts }), 0)}
      </div>
      <details><summary>Wounds and departures</summary>
        {s.party.map(c => <div class="fields">{num(`${c.name}: wounds (+ or −)`, e.wounds?.[c.id] ?? 0, n => set({ wounds: { ...e.wounds, [c.id]: n } }))}
          {c.id !== 'prince' && <label class="check"><input type="checkbox" checked={!!e.remove?.includes(c.id)} onChange={() => set({ remove: toggle(e.remove, c.id) })} />{c.name} is gone</label>}</div>)}
      </details>
      <details><summary>Someone joins you</summary>
        <div class="fields">
          <label>Name<input value={newcomer.name} onInput={ev => setNewcomer({ ...newcomer, name: ev.currentTarget.value })} /></label>
          <label>Kind<select value={newcomer.kind} onChange={ev => setNewcomer({ ...newcomer, kind: ev.currentTarget.value })}>
            {['human', 'guide', 'priest', 'monk', 'magician', 'wizard', 'witch', 'elf', 'dwarf', 'halfling', 'other'].map(k => <option>{k}</option>)}</select></label>
          {num('Combat skill', newcomer.skill, skill => setNewcomer({ ...newcomer, skill }), 0)}
          {num('Endurance', newcomer.endurance, endurance => setNewcomer({ ...newcomer, endurance }), 1)}
          {num('Gold a day', newcomer.wage, wage => setNewcomer({ ...newcomer, wage }), 0)}
          <label class="check"><input type="checkbox" checked={newcomer.mounted} onChange={() => setNewcomer({ ...newcomer, mounted: !newcomer.mounted })} />With a horse</label>
        </div>
      </details>
      <details><summary>Possessions, place and time</summary>
        <div class="fields">
          <label>Gain<select value="" onChange={ev => { if (ev.currentTarget.value) set({ possessionsAdd: [...(e.possessionsAdd ?? []), ev.currentTarget.value] }); ev.currentTarget.value = ''; }}>
            <option value="">Choose</option>{items.map(i => <option value={i}>{itemName(i)}</option>)}</select></label>
          <label>Lose or use up<select value="" onChange={ev => { if (ev.currentTarget.value) set({ possessionsRemove: toggle(e.possessionsRemove, ev.currentTarget.value) }); ev.currentTarget.value = ''; }}>
            <option value="">Choose</option>{[...new Set(s.possessions)].map(i => <option value={i}>{itemName(i)}</option>)}</select></label>
          <label>Move to hex<select value={e.hex ?? ''} onChange={ev => set({ hex: ev.currentTarget.value || undefined })}><option value="">Stay in {s.hex}</option>{allHexes.map(h => <option>{h}</option>)}</select></label>
          {num('Day on the time track', e.day ?? s.day, day => set({ day }), s.day)}
        </div>
        {!!e.possessionsAdd?.length && <p>Gaining: {e.possessionsAdd.map(itemName).join(', ')} <button onClick={() => set({ possessionsAdd: [] })}>Clear</button></p>}
        {!!e.possessionsRemove?.length && <p>Losing: {e.possessionsRemove.map(itemName).join(', ')} <button onClick={() => set({ possessionsRemove: [] })}>Clear</button></p>}
        <label class="check"><input type="checkbox" checked={!!e.win} onChange={() => set({ win: !e.win })} />The text says you win the game</label>
      </details>
      <details><summary>A fight</summary>
        <div class="fields">
          <label>Name<input value={foe.name} onInput={ev => setFoe({ ...foe, name: ev.currentTarget.value })} /></label>
          {num('How many', foe.count, count => setFoe({ ...foe, count }), 1)}
          {num('Combat skill', foe.skill, skill => setFoe({ ...foe, skill }), 0)}
          {num('Endurance', foe.endurance, endurance => setFoe({ ...foe, endurance }), 1)}
          <label>Wealth code<select value={foe.wealth} onChange={ev => setFoe({ ...foe, wealth: +ev.currentTarget.value })}>{codes.map(c => <option>{c}</option>)}</select></label>
          <label>Start<select value={foe.start} onChange={ev => setFoe({ ...foe, start: ev.currentTarget.value as FightStart })}>
            <option value="weSurprise">You surprise them</option><option value="weFirst">You strike first</option><option value="theyFirst">They strike first</option><option value="theySurprise">They surprise you</option></select></label>
        </div>
        <button onClick={ev => submit({ fight: foe }, ev)}>Record the above and fight</button>
      </details>
      <label>Note for your journey<input value={e.note ?? ''} onInput={ev => set({ note: ev.currentTarget.value || undefined })} /></label>
      {problem && <p role="alert">That cannot be right: {problem}.</p>}
      <div class="buttons">
        <button class="main" onClick={ev => submit({}, ev)}>{morning ? 'Done' : 'Done, go on with the day'}</button>
        {!morning && <button onClick={ev => submit({ endDay: true }, ev)}>Done, and nothing more today</button>}
      </div>
    </div>
  );
}

/** Keeps what was typed as it is: a minus sign alone is not a number yet. */
function Num({ label, start, on, min }: { label: string; start: number; on: (n: number) => void; min?: number }) {
  const [text, setText] = useState(String(start));
  return <label>{label}<input type="number" value={text} min={min} onInput={ev => { setText(ev.currentTarget.value); on(ev.currentTarget.valueAsNumber || 0); }} /></label>;
}

/** Dice for sections played by hand. They do not touch the game. */
function Dice() {
  const [rolled, setRolled] = useState<number[]>([]);
  const roll = (n: number) => setRolled(Array.from({ length: n }, () => (crypto.getRandomValues(new Uint32Array(1))[0] % 6) + 1));
  return <p class="loose">Loose dice: {[1, 2, 3].map(n => <button onClick={() => roll(n)}>{n}</button>)} {rolled.length > 0 && <output>{rolled.join(' + ')}{rolled.length > 1 && ` = ${rolled.reduce((a, b) => a + b)}`}</output>}</p>;
}
