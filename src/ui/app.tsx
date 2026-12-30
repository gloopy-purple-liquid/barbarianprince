import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import notice from '../../sources/NOTICE.md?raw';
import { Battle } from './battle.tsx';
import { Booklet } from './booklet.tsx';
import { Help } from './help.tsx';
import { Journey } from './log.tsx';
import { MapView } from './map.tsx';
import { PartySheet, Status } from './party.tsx';
import { Doom, PromptPanel } from './prompt.tsx';
import { atTitle, autoRoll, battle, battleShut, cannotSave, doomed, download, game, lastResult, newGame, now, path, reading, resume, setAutoRoll, setSound, sound, trouble } from './store.ts';
import './style.css';

/** r202: a returning player may adjust wit & wiles by the last result. */
export function NewGame() {
  const last = lastResult.value, offer = last && Math.min(6, Math.max(2, last.wits + (last.won ? -1 : 1)));
  const [carry, setCarry] = useState(false);
  return (
    <div class="new-game">
      {offer && <label class="check"><input type="checkbox" checked={carry} onChange={() => setCarry(!carry)} />
        {last!.won ? `You won last time. For a harder game, start with wit & wiles of ${offer} instead of rolling` : `You lost last time. Start with wit & wiles of ${offer} instead of rolling`} (r202)</label>}
      <button class="main" onClick={() => newGame(carry && offer ? { wits: offer } : {})}>New game</button>
    </div>
  );
}

const TABS = ['Booklet', 'Party', 'Journey', 'Help'] as const;

function Table() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Booklet'), [asking, setAsking] = useState(false);
  // Opening a section from anywhere turns to the booklet.
  useEffect(() => { if (reading.value) setTab('Booklet'); }, [path.value]);
  useEffect(() => { setAsking(false); setTab('Booklet'); }, [game.value]);
  return (
    <main class="table-top">
      <MapView />
      <div class="side">
        <div class="tabs" role="tablist">
          {TABS.map(t => <button role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}
          <label class="check"><input type="checkbox" checked={autoRoll.value} onChange={e => setAutoRoll(e.currentTarget.checked)} />Roll routine checks</label>
          <label class="check sound"><input type="checkbox" checked={sound.value} onChange={e => setSound(e.currentTarget.checked)} />Sound</label>
          <button class="quiet" aria-expanded={asking} onClick={() => setAsking(!asking)}>Restart</button>
        </div>
        {asking && <div class="restart"><p>This ends your current game.</p><NewGame /><div class="buttons"><button onClick={() => setAsking(false)}>Keep playing</button><button onClick={() => { atTitle.value = true; }}>Title page</button></div><p class="mods">The title page keeps your game.</p></div>}
        <div class="page" role="tabpanel" tabIndex={0} aria-label={tab} key={tab + (reading.value ?? now.value!.promptNo) + (now.value!.review ? 'review' : '')}>
          {tab === 'Booklet' ? <Booklet /> : tab === 'Party' ? <PartySheet /> : tab === 'Journey' ? <Journey /> : <Help />}
        </div>
        {!battle.value || battleShut.value ? <PromptPanel /> : null}
      </div>
      <Status onParty={() => setTab('Party')} />
      {battle.value && !battleShut.value && <Battle />}
      {doomed.value && <Doom />}
    </main>
  );
}

function Title() {
  return (
    <main class="title">
      <div class="shelf">
        <div class="stand"><div class="box"><img class="front" src="cover.jpg" width={352} height={598} alt="The box of Barbarian Prince, a game by Arnold Hendrick. Cover painting by Frank Cirocco: Cal Arath in a winged helmet, with sword and shield." /><span class="spine" /></div></div>
        <img class="figure" src="minis/prince.webp" alt="" />
      </div>
      <div class="intro">
        <h1>Barbarian<br />Prince</h1>
        <p>A solo adventure from 1981. You are Cal Arath, rightful heir to the Northlands. You win the moment you are north of the Tragoth River with 500 gold of your own. You have ten weeks.</p>
        <p>This is the board game as printed, with its map and booklets. The game rolls the dice, keeps the books and finds the right section.</p>
        {game.value && !game.value.state.result && <div class="continue"><button class="main" onClick={() => { atTitle.value = false; }}>Continue your game</button><p class="mods">A new game ends it.</p></div>}
        {!trouble.value && <NewGame />}
        <details class="first"><summary>New to the game? How to play</summary><Help /></details>
      </div>
    </main>
  );
}

function App() {
  const t = trouble.value;
  return (
    <>
      {t && <div class="trouble" role="alert"><p>{t.message}</p><div class="buttons"><button onClick={() => download(t.save)}>Download save</button><NewGame /></div></div>}
      {cannotSave.value && <p class="trouble" role="status">Your browser does not allow this page to save. The game will be lost when you close it.</p>}
      {game.value && !atTitle.value ? <Table /> : <Title />}
      <footer class={game.value && !atTitle.value ? 'playing' : ''}>
        <details><summary>Barbarian Prince © 1981 Heritage USA, now Reaper Miniatures. Shared free of charge under their permission notice.</summary><pre>{notice}</pre></details>
      </footer>
    </>
  );
}

resume();
render(<App />, document.getElementById('app')!);
