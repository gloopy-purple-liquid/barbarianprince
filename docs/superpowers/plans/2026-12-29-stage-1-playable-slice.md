# Barbarian Prince Stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser game on the original map where the owner can play a full 70-day game, with 17 events automated and the rest resolved by hand.

**Architecture:** The rules engine is a set of generator functions that `yield` a prompt and receive an answer. A saved game is the seed plus the list of answers; loading replays them, so any prompt, including mid-combat, can be resumed exactly. Section text and tables are JSON; quirky events are handlers keyed by section id. The Preact UI only renders the current prompt and state.

**Tech Stack:** TypeScript 7.1, Vite 8.4, Preact 11.3, Vitest 5.1, Playwright 1.66, Node 25. Pin exact versions.

**Spec:** `docs/superpowers/specs/2026-12-29-digital-barbarian-prince-design.md`

## Global Constraints

- `src/engine/` imports nothing from `src/ui/` and no browser API. No `Math.random` or `Date` in the engine.
- Every die roll goes through a `roll` prompt and produces a log entry with dice, modifiers, table and result.
- Booklet wording is never paraphrased. Typo fixes go in `data/text-fixes.json`, interpretations in `data/rulings.json`.
- Source priority: ruling, official errata, photo of the 1981 print, retyped files.
- Reaper's permission notice and copyright credit are in the README, beside the originals in `sources/`, and in the game's footer. Always free.
- Nothing is pushed or deployed without the owner's say-so.
- Look: white page, black serif text, purple logo colour, original line art. Everything works by keyboard; nothing depends on colour alone.
- Rules references below (r205, r220c...) mean: implement that section of `sources/rules.txt` exactly. Read it before starting the task.

## Review Focus

1. Reloading the page in the middle of a fight: returns to the same prompt with the same wounds and dice (Task 4, Task 13).
2. A double click on Roll or an option: one answer is consumed, not two (Task 4).
3. A follower or mount carrying loads dies, deserts or is abandoned: the player must drop or reassign the excess before travelling, and food and gold never go negative (Task 5).
4. Escaping from a hex with a single legal direction (0101, 0114, 1301, 1401, 1501, 1523, 1823, 2001, 2012): rerolls end at that direction, without dozens of clicks (Task 7).
5. An evening with no gold and no food, alone or with followers and mounts: resolves to starvation and desertion checks, never a dead end (Task 9).

## File structure

```
data/      board.json  sections/{rules,events}.json  tables.json  rulings.json  errata.json  text-fixes.json
sources/   originals (rules.txt, events.txt, errata.txt, travel photo, map jpg), NOTICE.md
src/engine/ types.ts board.ts rng.ts game.ts state.ts party.ts combat.ts refs.ts travel.ts day.ts
            evening.ts town.ts treasure.ts manual.ts events/{index,encounters,hazards}.ts
src/ui/     app.tsx map.tsx booklet.tsx prompt.tsx combat.tsx evening.tsx party.tsx log.tsx manual.tsx store.ts style.css
tools/      import-text.ts check-data.ts autoplay.ts
tests/      engine/*.test.ts  data/*.test.ts  e2e/*.spec.ts
```

## Core types (`src/engine/types.ts`, created in Task 2, extended only as stated)

```ts
export type HexId = string;                       // "0101"
export type Dir = 'N'|'NE'|'SE'|'S'|'SW'|'NW';    // die 1..6 in this order
export type Terrain = 'farmland'|'countryside'|'forest'|'hills'|'mountains'|'swamp'|'desert';
export interface Mount { id: string; kind: 'horse'|'pegasus'; starvedDays: number }
export interface Character {
  id: string; name: string; kind: string;         // 'prince' | 'priest' | 'wolf' ...
  skill: number; endurance: number; wounds: number; poison: number;
  wealth: number; gold: number; mount: Mount | null; starvedDays: number;
  terms: { type:'prince'|'free'|'wage'|'share'|'escapee'; wage?: number; groupId?: string; paidThroughDay?: number };
  guide: boolean; caughtCold?: boolean;
}
export interface GameState {
  day: number; hex: HexId; riverSide: HexId[] | null;  // hexes reachable without crossing, after r205d
  witsBase: number; party: Character[];                // party[0] is the prince
  spareMounts: Mount[]; food: number; possessions: string[]; // section ids, e.g. "e180"
  hexMemory: Record<HexId, { visited?: boolean; escaped?: boolean; barred?: boolean; halfPrice?: boolean; newsBonus?: boolean }>;
  effects: { type: string; untilDay: number; data?: unknown }[];
  trail: string[]; log: LogEntry[]; result: null | { won: boolean; reason: string };
}
export interface LogEntry { day: number; section: string; text: string; roll?: { dice: number[]; mods: {label:string; value:number}[]; total: number } }
export type Prompt = { sectionId: string } & (
  | { kind:'choose'; text: string; options: { id: string; label: string; disabled?: string }[] }
  | { kind:'roll'; dice: 1|2|3; purpose: string; bookkeeping: boolean }
  | { kind:'hex'; hexes: { id: HexId; lost: number|null; event: number }[] }
  | { kind:'amount'; text: string; min: number; max: number }
  | { kind:'match'; ours: string[]; theirs: string[]; suggested: Record<string,string> }
  | { kind:'manual' } | { kind:'over' });
export type Answer = string | number | Record<string,string> | ManualEdit | null;   // null acknowledges a roll
export type Flow<T = void> = Generator<Prompt, T, Answer>;
```

---

### Task 1: New project in place of the old one

**Files:** Delete `main.go go.mod go.sum game/ ui/ coverage.out barbarianprince PLAN.md .DS_Store`. Create `package.json tsconfig.json vite.config.ts index.html src/ui/app.tsx .gitignore .github/workflows/ci.yml sources/ tools/import-text.ts data/sections/*.json data/text-fixes.json data/errata.json`. Rewrite `README.md`. Move the map jpg to `sources/`.
**Test:** `tests/data/sections.test.ts`

**Interfaces — Produces:** `data/sections/{rules,events}.json`: `Record<string, { id: string; title: string; body: Block[]; source: 'retyped'|'photo'; erratum?: string }>` where `Block = { p: string } | { table: { head: string[]; rows: string[][] } }`. `npm run check` runs typecheck, tests and data checks.

- [ ] **Step 1:** Remove the listed files with `git rm` in their own commit, so the old game stays in history.
- [ ] **Step 2:** Copy the originals listed in the spec from https://dwarfstar.brainiac.com/barbarianprince/ into `sources/` (`textutil -convert txt` for the .doc files). `NOTICE.md` holds the full 2003 permission text verbatim.
- [ ] **Step 3: Write the failing test**

```ts
test('all sections imported', () => {
  expect(Object.keys(events)).toHaveLength(181);            // e001-e166, e180-e195 less gaps
  for (const id of ['r201','r220','r226','r300','r343']) expect(rules[id]).toBeDefined();
  expect(events.e003.title).toBe('Swordsman');
  const t = events.e003.body.find(b => 'table' in b)!.table;
  expect(t.head).toEqual(['die roll','talk','*evade','fight']);
  expect(t.rows[3]).toEqual(['4','hireling r339','bribe (5) r322','attacked r306']);
});
test('no known typos survive', () => expect(JSON.stringify([rules, events])).not.toMatch(/\bel5\d|i309|4-&|hider318/));
```
- [ ] **Step 4:** Run `npx vitest run tests/data`. Expected: FAIL, files missing.
- [ ] **Step 5:** Implement `tools/import-text.ts`: parse both text files into the shape above, applying `text-fixes.json` entries `{ section, from, to, why }`, each of which must match exactly once. If the section count differs from 181, list the ids and correct the test only after checking them against the PDF.
- [ ] **Step 6:** Fill `errata.json` with every line of the official errata as `{ section, text, status: 'merged'|'applied' }`, deciding status by reading the retyped text. `applied` ones appear as `erratum` on the section.
- [ ] **Step 7:** Run `npm run check`. Expected: PASS. Commit.

### Task 2: Verified board

**Files:** Create `data/board.json data/rulings.json src/engine/types.ts src/engine/board.ts`. Test: `tests/engine/board.test.ts`

**Interfaces — Produces:**
`neighbor(h: HexId, d: Dir): HexId|null`, `dirBetween(a,b): Dir|null`, `riverBetween(a,b): boolean`, `roadBetween(a,b): boolean`, `hexInfo(h): { terrain: Terrain; site?: 'town'|'castle'|'temple'|'ruins'; name?: string; oasis?: boolean }`, `distance(a,b): number`, `nearestSettlement(h): { id: HexId; distance: number }` (town, castle or temple; ties go to the lowest hex number), `isNorth(h): boolean`, `hexPolygon(h): [number,number][]` in map-image pixels (port `map-draft/lat.py`).

- [ ] **Step 1: Second reading.** Without opening `map-draft/board.json`, re-read terrain and roads for all 460 hexes from fresh tile crops (`map-draft/` scripts make them) into `map-draft/second-reading.json`. Diff the two. Re-examine each difference at high zoom. Bring any still in doubt to the owner in one message. Save the result as `data/board.json`.
- [ ] **Step 2:** Enter every ruling from the spec's table in `rulings.json` as `{ id, sections, issue, sources, ruling, why, decidedBy }`.
- [ ] **Step 3: Write the failing test**

```ts
test('geometry', () => {
  expect(neighbor('0102','NE')).toBe('0201'); expect(neighbor('0201','SE')).toBe('0302');
  expect(neighbor('0101','N')).toBeNull(); expect(distance('0101','0103')).toBe(2);
});
test('rules text agrees with the map', () => {
  expect(roadBetween('1318','1319') && riverBetween('1318','1319')).toBe(true);     // the bridge in r205d
  for (const h of ['1016','1117','1118']) expect(riverBetween('1017', h)).toBe(true); // r205d example
  expect(hexInfo('1212').site).toBe('castle'); expect(hexInfo('2018').site).toBe('temple');
});
test('north of the Tragoth is exactly 21 hexes', () =>
  expect(allHexes.filter(isNorth)).toEqual(['0101','0201','0301','0302','0401','0501','0502','0601','0701','0801',
    '0901','1001','1101','1201','1301','1501','1601','1701','1801','1901','2001']));
test('every river and road joins neighbours; every hex has a dry way out', () => { /* loop over board data */ });
```
- [ ] **Step 4:** Implement `board.ts`. Run `npx vitest run tests/engine/board.test.ts`. Expected: PASS. Commit.

### Task 3: Tables

**Files:** Create `data/tables.json tools/check-data.ts`. Test: `tests/data/tables.test.ts`

**Interfaces — Produces:** `tables.travel: Record<Terrain|'river'|'road'|'airborne', { lost: number|null; event: number; refs: string[6]; hunt: boolean; fodder: boolean }>`, `tables.refs: Record<'r231'..'r280', string[6]>`, `tables.treasure: Record<string, string[6]>` (r226, keys '0'..'110','A','B','C'), `tables.combat: Record<number, number>`, `tables.hire`, `tables.news`, `tables.ruins`, `tables.options: Record<eventId, Record<optionId, Record<roll, { ref: string; amount?: number }>>>` for all events with option tables.

- [ ] **Step 1: Write the failing test**

```ts
test('photo of the 1981 sheet wins over the retyped file', () => {
  expect(tables.refs.r237).toEqual(['e052','e055','e057','e051','e034','e072']);
  expect(tables.refs.r242.slice(0,2)).toEqual(['e072','e072']);
  expect(tables.refs.r245[1]).toBe('e112'); expect(tables.refs.r250[5]).toBe('e112');
});
test('spot values', () => {
  expect(tables.travel.swamp).toMatchObject({ lost: 5, event: 10, hunt: true, fodder: false });
  expect(tables.travel.road.lost).toBeNull();
  expect(tables.treasure['5']).toEqual(['2','3+A','4','6+A','7','8+A']);
  expect(tables.combat).toEqual({ '-1':1,3:1,5:1,8:1,11:1,10:2,12:2,13:2,17:2,14:3,16:5,18:5,19:5,20:6 });
  expect(tables.options.e002.evade[7]).toEqual({ ref: 'r312' });
});
```
- [ ] **Step 2:** Build `tables.json` (generate from section JSON where possible). Run the test. Expected: PASS.
- [ ] **Step 3:** `check-data.ts` fails when: a reference does not resolve and has no ruling; an option label's family (hide, escape, pass, bribe, surprise, attack, converse, inquiry...) differs from its target section's title and has no ruling; an option table has a gap in its die range; a ruling, fix or erratum names a missing section. Add a test that feeds it a table with `hide` pointing to `r219` and expects one error.
- [ ] **Step 4:** Run `npm run check`; turn each genuine finding into a ruling. Commit.

### Task 4: Game driver

**Files:** Create `src/engine/rng.ts game.ts state.ts`. Test: `tests/engine/game.test.ts`

**Interfaces — Produces:**
`class Game { static start(seed: number, opts?: { wits?: number }): Game; static load(save: Save): Game; prompt: Prompt; promptNo: number; state: Readonly<GameState>; answer(promptNo: number, a: Answer): void; save(): Save }`,
`interface Save { version: string; seed: number; opts: object; answers: Answer[] }` where `version` is a build-time hash of `src/engine` and `data`,
`roll(ctx, dice, purpose, o: { section: string; mods?: Mod[]; bookkeeping?: boolean }): Flow<{ dice: number[]; total: number }>`,
`choose(ctx, section, text, options): Flow<string>`, `interface Ctx { s: GameState; rng: Rng }`,
and test helper `tests/engine/script.ts`: `run(flow, { dice: number[]; answers: Answer[] })`, which supplies scripted dice and fails if any are left over.

- [ ] **Step 1: Write the failing tests:** `same seed and answers give identical state`; `load(save()) mid-flow restores the same prompt and state`; `answer() with an old promptNo is ignored`; `an invalid answer throws and leaves state unchanged`; `load refuses a different version with SaveVersionError`; `an exception inside a rule surfaces as EngineError carrying save() up to the last good answer`.
- [ ] **Step 2:** Implement. Seeded generator: mulberry32. Start hex and wits rolls follow e001 and r202 (1 counts as 2; ruling: result 3 starts at 0901); starting gold is one roll on wealth code 2.
- [ ] **Step 3:** Run `npx vitest run tests/engine/game.test.ts`. Expected: PASS. Commit.

### Task 5: Party, loads and wounds

**Files:** Create `src/engine/party.ts`. Test: `tests/engine/party.test.ts`

**Interfaces — Produces:** `wits(s)` (true love and elf bonuses included), `effectiveSkill(c)`, `isUnconscious(c)`, `isDead(c)`, `wound(ctx, id, n, o?: { poison?: boolean }): Flow`, `removeFromParty(ctx, id, why: 'dead'|'deserted'|'abandoned'|'left'): Flow`, `join(ctx, c, terms)`, `capacity(s): number`, `load(s): number`, `settleLoads(ctx): Flow` (prompts until load <= capacity), `partySpeed(s): 1|2`, `allMounted(s)`, `gainGold(ctx, n): Flow` (offers shares to `share` followers, r331 and r340).

- [ ] **Step 1: Write the failing tests** with these values: man on foot carries 10; mount carries 30, or rider plus 10; 101 gold is 2 loads; each starved day halves capacity rounding down and costs 1 skill (r216b); wounds at half endurance or more is serious; wounds = endurance - 1 is unconscious with skill 0; prince unconscious rolls 4+ carried (20 loads), 3 or less loses followers, gold and possessions (r221b); prince death sets `result.won = false`; killing the porter of a full party makes `settleLoads` prompt, and food and gold stay >= 0; removing one of a `groupId` group removes all.
- [ ] **Step 2:** Implement. Run the test. Expected: PASS. Commit.

### Task 6: Combat

**Files:** Create `src/engine/combat.ts treasure.ts`. Test: `tests/engine/combat.test.ts`

**Interfaces — Produces:** `fight(ctx, o: { section: string; foes: Character[]; start: 'weSurprise'|'weFirst'|'theyFirst'|'theySurprise'; noEscape?: boolean; afterRound?: (ctx, foes) => Flow }): Flow<'won'|'escaped'|'routed'>`, `strikeResult(striker, target, dice): { total: number; wounds: number; mods: Mod[] }`, `loot(ctx, foes): Flow`, `rollWealth(ctx, code): Flow<{ gold: number; item?: string }>`, `escape(ctx): Flow` is imported from `travel.ts` (Task 7); until then pass it in as a parameter.

- [ ] **Step 1: Write the failing tests**

```ts
test('booklet worked example, r220c', () => {
  const dwarf = mk({ skill: 6, endurance: 7 }), prince = mk({ skill: 8, endurance: 9, wounds: 1 });
  expect(strikeResult(dwarf, prince, [5,5])).toMatchObject({ total: 8, wounds: 1 });
  prince.wounds = 2;
  expect(strikeResult(prince, dwarf, [3,4])).toMatchObject({ total: 8, wounds: 1 });
});
```
Also: target at half endurance gives +2; striker at half gives -2 in total; surprise gives one free strike round, then strikes first; kills apply before the other side strikes back; escape needs 4+ and replaces all our strikes; after a kill a 6 routs and gives no loot; no rout if any foe has skill or endurance 9+; foes are matched so every character faces someone; loot rolls r226 per foe only after `won`; an item letter rolls again on that line.
- [ ] **Step 2:** Implement. Foe target choice: spread evenly over our conscious characters, in party order (add as a ruling). Run. Expected: PASS. Commit.

### Task 7: Travel, escape and hiding

**Files:** Create `src/engine/travel.ts`. Test: `tests/engine/travel.test.ts`

**Interfaces — Produces:** `travelAction(ctx): Flow`, `escape(ctx): Flow`, `hide(ctx): Flow`, `follow(ctx): Flow`, `travelEvent(ctx, line: keyof Tables['travel'], h: HexId): Flow` which calls `runSection(ctx, id): Flow<Outcome>` from `events/index.ts` (stub here; Task 11 fills it), `type Outcome = 'done'|'dayOver'|'retry'|'joined'`.

- [ ] **Step 1: Write the failing tests:** lost total 9 leaving countryside keeps the hex, still checks an event for the target terrain, and ends movement; a guide gives -1 and deserts on 4+ if still lost; a road move has no lost roll and rolls the terrain line only if no road event happened; river crossing order is river lost, river event, entered-terrain lost, terrain event; lost after crossing sets `riverSide`, and the next day from 1017 allows 1016, 1117 and 1118 without a river roll; a road over a river (1318 to 1319) needs no river roll; all-mounted parties get a second move, others do not; an event returning `dayOver` stops movement; entering a hex sets `visited`; escape rerolls river and off-map directions, sets `escaped` on the hex left, and creates no new event; **from 1401 only SW succeeds, and rerolls are flagged `bookkeeping` after the first**.
- [ ] **Step 2:** Implement r204, r205, r218, r219. Flying and rafting are stage 2. Run. Expected: PASS. Commit.

### Task 8: References r300-r343

**Files:** Create `src/engine/refs.ts`. Test: `tests/engine/refs.test.ts`

**Interfaces — Consumes:** Tasks 5-7. **Produces:** `interface Encounter { section: string; foes: Character[]; leaderFirst?: boolean; witsMod?: number; onKilled?: (ctx) => Flow; fightOptions?: Partial<Parameters<typeof fight>[1]> }`, `runRef(ctx, ref: string, enc: Encounter, o?: { amount?: number; dieMod?: number }): Flow<Outcome>`, `encounter(ctx, enc, o: { options: string[]; dieMods?: (opt: string) => Mod[]; replace?: (opt: string) => string|null }): Flow<Outcome>` which offers the options, rolls on `tables.options`, runs the ref, and on `retry` offers the remaining options again.

- [ ] **Step 1: Write the failing tests**, one per reference using scripted dice, checking both sides of each threshold. Fixed points: "equals or exceeds" (r301, r305, r308, r314, r317, r326, r327, r336, r338, r340) versus "exceeds" (r302, r306, r309, r315, r318, r328, r329, r337, r339); r303 and r320 party size less than die, r319 less than or equal; r321 and r326 go to r330 at +1, r323 and r329 at -1; r330 clamps to 2..12; r332 and r333 set wage 2, r338 wage 1 if wits exceed the die, 2 if equal; r335 joins as `escapee`; r341 always ends the day; r343 cycles through the party until a 6. A refusal to pay in r331-r333 rolls its follow-up table. When every option has failed with `retry`, go to r330 (add as a ruling).
- [ ] **Step 2:** Implement. Assassin (r341 result 2) and r340 result 1-2 target the prince only. Run. Expected: PASS. Commit.

### Task 9: The day and the evening

**Files:** Create `src/engine/day.ts evening.ts`. Test: `tests/engine/day.test.ts`

**Interfaces — Produces:** `playGame(ctx): Flow` (the root flow `Game` runs), `evening(ctx): Flow`, `checkResult(ctx): void` called after every answer, `legalActions(s): { id: 'rest'|'travel'|'cache'|'news'|'hire'|'audience'|'offering'|'ruins'; disabled?: string }[]`.

- [ ] **Step 1: Write the failing tests:**
  - Sequence: morning effects, action, e002 check if north, postponed events after the meal (wolves), evening, next day.
  - Rest heals 1 non-poison wound each, only if no combat or escape happened that day.
  - Hunting: skill + half current endurance - 2d6, +1 guide; a 12 rolls 1d6 wounds for the hunter; not allowed in a settlement, mountains, desert or while hiding; farmland rolls 5 for e017 and 6 for e050 with +2.
  - Food: 1 per person, 2 per mount without fodder, doubled in desert without oasis; buying in a settlement costs 1 gold each; stores 1 gold per unit only after a full day there.
  - Unfed followers desert on 2d6 - wits >= 4; food must be shared or withheld from all.
  - Lodging: 1 gold per room, prince and spellcasters or clergy alone, others two per room, stables 1 per mount; without rooms desert on 2d6 - wits >= 4; without stables each mount is stolen on 4+.
  - Unpaid wages: that follower leaves. Escapees leave on entering a settlement.
  - **No gold, no food, one follower, one horse in the mountains: the evening finishes with only bookkeeping rolls.**
  - Victory the moment `isNorth(hex)` and the prince's gold >= 500, including mid-day; 499 does not win; a follower's gold does not count. After day 70's evening the game is lost.
- [ ] **Step 2:** Implement r203, r215, r216, r217, r222, e001, e002 timing. Run. Expected: PASS. Commit.

### Task 10: Town actions and the by-hand panel

**Files:** Create `src/engine/town.ts manual.ts`. Test: `tests/engine/town.test.ts`

**Interfaces — Produces:** `hireAction newsAction audienceAction offeringAction ruinsAction cacheAction (ctx): Flow`; `interface ManualEdit { gold?: number; food?: number; wounds?: Record<string,number>; add?: Character[]; remove?: string[]; possessionsAdd?: string[]; possessionsRemove?: string[]; hex?: HexId; day?: number; endDay?: boolean; fight?: { foes: Character[]; start: 'weSurprise'|'weFirst'|'theyFirst'|'theySurprise' }; win?: boolean; note?: string }`; `manualSection(ctx, id): Flow<Outcome>`.

- [ ] **Step 1: Write the failing tests:** every r210 result for hiring, with prices from the text, and result 9 rolling r209 at -1; r209 modifiers (+1 for spending 5 gold, +1 for wits 5 or more, +1 remembered from result 5); audience, offering and ruins roll their real tables, then open `manualSection`; a manual edit applies exactly, logs every change as "by hand", rejects negative gold, food or day and off-map hexes, and runs a fight through `fight()`; buying a horse adds a mount.
- [ ] **Step 2:** Implement. Loop on the `manual` prompt until the player submits an edit without a `fight`. Run. Expected: PASS. Commit.

### Task 11: The seventeen events

**Files:** Create `src/engine/events/index.ts encounters.ts hazards.ts`. Test: `tests/engine/events.test.ts`

**Interfaces — Produces:** `runSection(ctx, id): Flow<Outcome>`: r231-r280 roll on their table; ids in `handlers: Record<string, (ctx) => Flow<Outcome>>` run; anything else goes to `manualSection`.

- [ ] **Step 1: Write the failing tests**, for each event, covering its set-up and exceptions as printed:
  - e002: die - 3, +1 in Ogon or Weshor, happens on 1+; 1d6 guards 5/4/w4; evade +1 if all mounted.
  - e003 6/6/w7 mounted. e004 leader 6/6/w50 mounted plus 1d6 men 5/4/w4, mounted only if one or two; evade +1 if any mounts, capped at 6. e005 1d6+1 amazons 6/5/w4, one group.
  - e006 dwarf 6/7/w21; option first, then companions; +1 if alone; result 6 opens e058 by hand; a dwarf who joins reveals mines, recorded as a note.
  - e007 elf 5/5/w15; companion die as printed; wits -1 during the event; +2 on the die in forest; joining gives +1 wits; result 2 opens e071 by hand.
  - e008 halfling 3/6/w4; after each round he escapes on 2+; talking ends the day.
  - e018 priest 3/3/w25 on a donkey (treated as a horse); if killed, 5-6 gives the mark of Cain: followers whose roll exceeds wits desert, later monks and priests refuse to join, temple audiences are closed.
  - e022 rolls to e019, e020 or e021, by hand.
  - e050 only within 3 hexes of a settlement; nearest Ogon or Weshor gives e002; mounted on 5+; 1d6+1 mounted or 1d6+3 on foot, 5/4/w4; +2 if visited and not escaped, +1 if never visited, 0 if wanted.
  - e051 party size + 2 in total, one leader 6/6/w15, the rest 5/4/w1, they surprise us.
  - e052 2d6 goblins 3/3/w1 plus hobgoblin 6/5/w5; escape or follow, as printed.
  - e075 postponed until after the meal; ignored in settlements; 3d6 wolves 3/3; start by r309; no escape; one mount lost per round while wolves live.
  - e078 only for mounted parties off road; halt, or lose die - 3 horses; carries to tomorrow if it came after the last move.
  - e079 stops movement; 5-6 catches cold for 1 wound; next morning 4+ continues with the mount and travel risks as printed; clears on the second morning.
  - e128 every one of the 11 results; pegasus, potions and food at the printed prices; e009, e028, e147, e162 and e163 by hand.
- [ ] **Step 2:** Implement with `encounter()` where the event has an option table. Run. Expected: PASS.
- [ ] **Step 3:** Second reading: open each section's text beside its handler, tick it off in `docs/section-checklist.md`, and fix differences. Commit.

### Task 12: Automatic player

**Files:** Create `tools/autoplay.ts`. Test: `tests/engine/autoplay.test.ts`

**Interfaces — Produces:** `autoplay(seed: number, maxAnswers = 20000): { save: Save; result: GameState['result']; sectionsSeen: string[] }`, choosing uniformly among legal answers from its own seeded generator, and submitting an empty edit at manual prompts.

- [ ] **Step 1: Write the failing test:** 200 seeds all reach a result; after every answer day is 1-70, gold and food are integers >= 0, the hex exists, no dead character is in the party, and load <= capacity at each travel prompt; replaying each save gives an identical final state; all 17 events are seen at least once across the seeds.
- [ ] **Step 2:** Implement, fix what it finds, adding a regression test per bug. The test stays under 60 seconds; CI also runs `npm run autoplay -- 5000` split over 4 parallel jobs. Commit.

### Task 13: Map, booklet, prompts and saving

**Files:** Create `src/ui/{app,map,booklet,prompt,log,party}.tsx store.ts style.css`. Test: `tests/e2e/play.spec.ts`

**Interfaces — Produces:** `store.ts`: `game: Signal<Game|null>`, `act(a: Answer)` (passes the current `promptNo`), autosave to `localStorage['bp.save']` after every answer, `bp.lastResult` for the r202 adjustment. URL `?seed=N` fixes the seed for tests.

- [ ] **Step 1: Write the failing browser tests** at 1280x800: new game shows e001 text and the token on its start hex; choosing Travel highlights only legal hexes, and focusing one shows "Lost 9+ / Event 9+"; clicking Roll shows dice, modifiers, the highlighted row and a log line; **reload mid-fight shows the same prompt and wounds; a double click on Roll adds one log line**; the whole first day can be played with the keyboard; a corrupt or old-version save shows a message with "Start new game" and "Download save"; the footer shows the Reaper notice; after a loss a new game offers wits + 1, after a win an optional - 1.
- [ ] **Step 2:** Implement. Map: the jpg at reduced quality under 1.5 MB, SVG polygons from `hexPolygon`, drag, wheel and button zoom. Booklet: `Block[]` in order, references as links that preview the section, erratum and rulings notes beneath, trail above. Rolls marked `bookkeeping` run automatically if the setting is on.
- [ ] **Step 3:** Run `npx playwright test`. Expected: PASS. Take a screenshot, compare it with the spec's layout and look, and commit.

### Task 14: Combat, evening and by-hand screens

**Files:** Create `src/ui/{combat,evening,manual}.tsx`. Test: `tests/e2e/screens.spec.ts`

- [ ] **Step 1: Write the failing browser tests:** a fight lists both sides with skill, endurance and wounds, pre-fills the suggested matching, and shows each strike's arithmetic as in "6 - 8 + 10 = 8, one wound"; the evening panel shows hunting, food, wages and lodging with cost and desertion risk before confirming; the by-hand panel shows the section text, applies gold and a follower, starts a fight, and marks log lines "by hand"; the end screen shows the reason, the days taken and the full log.
- [ ] **Step 2:** Implement. Run `npm run check && npx playwright test`. Expected: PASS. Commit.

### Task 15: Owner playtest build

**Files:** Modify `README.md`. Create `docs/playtest-stage-1.md`.

- [ ] **Step 1:** Play one full game by hand in the browser with a fixed seed. Compare ten rolls, two fights and three evenings with the booklet. Log and fix defects, each with a test.
- [ ] **Step 2:** README: how to run (`npm ci && npm run dev`), what is and isn't automated, credits and notice. The playtest page lists the 17 events, open rulings, and what feedback decides stage 2.
- [ ] **Step 3:** Run the full check from a clean clone. Commit. Ask the owner to play, and separately whether to push to the public repo.
