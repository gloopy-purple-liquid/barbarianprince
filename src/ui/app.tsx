import { render } from 'preact';
import { useEffect, useErrorBoundary, useRef, useState } from 'preact/hooks';
import notice from '../../sources/NOTICE.md?raw';
import { Battle } from './battle.tsx';
import { Booklet } from './booklet.tsx';
import { Help } from './help.tsx';
import { Journey } from './log.tsx';
import { MapView } from './map.tsx';
import { PartySheet, Status } from './party.tsx';
import { Finale, PromptPanel } from './prompt.tsx';
import { reportUrl } from './report.ts';
import { atTitle, autoRoll, battle, battleShut, cannotSave, download, ended, game, lastResult, newGame, now, path, reading, resume, setAutoRoll, setSound, sound, trouble, pageBroke } from './store.ts';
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

function Menu({ shut }: { shut: () => void }) {
  const [asking, setAsking] = useState(false), g = game.value!, box = useRef<HTMLDivElement>(null);
  const report = () => {
    const { url, enclosed } = reportUrl(g.save(), `${now.value!.prompt.sectionId}, day ${g.state.day}`);
    if (!enclosed) download(JSON.stringify(g.save()));
    window.open(url, '_blank', 'noopener');
  };
  useEffect(() => {
    box.current!.querySelector('input')!.focus({ preventScroll: true });
    const away = (e: Event) => { if (!(e.target as Element).closest('.menu, .menu-button')) shut(); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);
  return (
    <div class="menu" id="menu" role="region" aria-label="Menu" ref={box} onKeyDown={e => { if (e.key === 'Escape') { shut(); document.querySelector<HTMLElement>('.menu-button')?.focus(); } }}>
      <label class="check"><input type="checkbox" checked={sound.value} onChange={e => setSound(e.currentTarget.checked)} />Sound</label>
      <label class="check"><input type="checkbox" checked={autoRoll.value} onChange={e => setAutoRoll(e.currentTarget.checked)} /><span>Roll routine checks<small>Dice that need no decision from you roll by themselves.</small></span></label>
      <button onClick={() => { atTitle.value = true; }}>Title page<small>Your game waits there.</small></button>
      <button onClick={report}>Report a problem<small>Opens a public form on GitHub, with your saved game. You need an account there.</small></button>
      <button aria-expanded={asking} onClick={() => setAsking(!asking)}>Restart</button>
      {asking && <div class="restart"><p>This ends your current game.</p><NewGame /><button onClick={shut}>Keep playing</button></div>}
    </div>
  );
}

function Table() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Booklet'), [menu, setMenu] = useState(false), { prompt, failed } = now.value!;
  // Opening a section from anywhere turns to the booklet.
  useEffect(() => { if (reading.value) setTab('Booklet'); }, [path.value]);
  useEffect(() => { setMenu(false); setTab('Booklet'); }, [game.value]);
  return (
    <main class={prompt.kind === 'hex' && !failed ? 'table-top choosing' : 'table-top'}>
      <MapView />
      <div class="side">
        <div class="tabs" role="tablist">
          {TABS.map(t => <button role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}
          <button class="menu-button" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>Menu</button>
        </div>
        {menu && <Menu shut={() => setMenu(false)} />}
        <div class="page" role="tabpanel" tabIndex={0} aria-label={tab} key={tab + (reading.value ?? now.value!.promptNo) + (now.value!.review ? 'review' : '')}>
          {tab === 'Booklet' ? <Booklet /> : tab === 'Party' ? <PartySheet /> : tab === 'Journey' ? <Journey /> : <Help />}
        </div>
        {!battle.value || battleShut.value ? <PromptPanel /> : null}
      </div>
      <Status onParty={() => setTab('Party')} />
      {battle.value && !battleShut.value && <Battle />}
      {ended.value && <Finale />}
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
        <p class="origin">The original game, with its map and booklets to print, lives on at <a href="https://dwarfstar.brainiac.com/ds_barbarianprince.html" target="_blank" rel="noopener">Dwarfstar Games</a>.</p>
        <details class="records"><summary>What this page records</summary>
          <p>To find bugs and see how the game is played, this site records when a game starts and how it ends: the day, the gold, and what killed you. If something breaks, it also records the error, the dice and the choices you clicked. It stores no names, no internet addresses, no cookies, and no words you type. Cloudflare, which hosts the site, counts visits.</p>
          <p>If your browser asks sites not to track you, the game records nothing.</p>
        </details>
      </div>
    </main>
  );
}

/** The page itself broke. The game is safe, so say that instead of leaving nothing on the screen. */
function Broken() {
  return <div class="trouble" role="alert"><p>Something went wrong on this page. Your game is saved. Try to load it again; if that does not help, please send the save file along with a note of what you were doing.</p>
    <div class="buttons">
      <button class="main" onClick={() => location.reload()}>Load again</button>
      {game.value && <button onClick={() => download(JSON.stringify(game.value!.save()))}>Download save</button>}
      <a href="https://github.com/gloopy-purple-liquid/barbarianprince/issues" target="_blank" rel="noopener">Report it</a>
      <button onClick={() => { newGame(); location.reload(); }}>New game</button>
    </div></div>;
}

function App() {
  const t = trouble.value, [broken] = useErrorBoundary(e => { console.error(e); pageBroke(e); });
  if (broken) return <Broken />;
  return (
    <>
      {t && <div class="trouble" role="alert"><p>{t.message}</p><div class="buttons"><button onClick={() => download(t.save)}>Download save</button><NewGame /></div></div>}
      {cannotSave.value && <p class="trouble" role="status">Your browser does not allow this page to save. The game will be lost when you close it.</p>}
      {game.value && !atTitle.value ? <Table key={game.value.save().seed} /> : <Title />}
      <footer class={game.value && !atTitle.value ? 'playing' : ''}>
        <details><summary>Barbarian Prince © 1981 Heritage USA, now Reaper Miniatures. Unofficial, shared free of charge under their permission notice.</summary><pre>{notice}</pre></details>
      </footer>
    </>
  );
}

resume();
render(<App />, document.getElementById('app')!);
