# Barbarian Prince: digital edition design

Date: 2026-12-29. Status: approved by owner 2026-12-29.

Items marked **[call]** were chosen by Claude, not by the project owner, and are open to correction.

## Intent

Barbarian Prince (Dwarfstar/Heritage USA, 1981) is a solo board game that is poorly supported outside a small enthusiast community. This project makes a faithful version that anyone can play in a browser.

Audience: people interested in this game, in board game history, and in solo games. Many will never have seen the box.

It should feel like sitting at the table: the original map, the booklet open beside it, dice you roll. The computer does the page-turning, table lookups and arithmetic.

## Goals

- The complete 1981 game: every rule (r201-r343) and every event (e001-e195), with the official errata.
- The booklet's wording on screen, as preserved in the retyped files (see Data encoding).
- Every roll shows the dice, the modifiers, the table used and the result.
- Playable by someone who has not read the rules.
- Every place where we interpret, correct or choose between sources is listed publicly.

## Non-goals

- Rebalancing, difficulty levels, new content, multiplayer, accounts, or server features.
- Reusing the old Go game's rules, events or map. It is not a source.

## Anti-goals (technically works, but a failure)

- A modern RPG with the Barbarian Prince name on it.
- Outcomes that appear without the player seeing why.
- Silent deviations from the booklet.

## Constraints

- **Copyright.** Reaper Miniatures owns the game. Its 2003 statement permits free posting of digitized copies, with the notice displayed and no charge. It does not clearly cover a playable adaptation. Development and private play go ahead; **public launch waits for the owner to contact Reaper and decide.** The game always shows credits and the permission notice, and is always free.
- **Repo: decided by owner 2026-12-29.** The new game replaces the old one in the existing public repo. The old Go code is removed in an ordinary commit, so it stays in the git history [call]. Reaper's permission notice and copyright credit go in the README and beside the original files in the same push that first adds booklet text [call]. The repo is public but the playable site is not launched until the copyright decision above.

## Approaches considered

1. **Events as data, run by a small rules engine. Picked.** Each entry can be compared with its booklet page, and scripts can find broken references. Costs more setup, and unusual events need custom code.
2. **Each event as its own code.** Fastest start, but rules scatter over about 180 functions and are hard to check against the original.
3. **Web screen on the old Go game.** Most reuse on paper, but its map was mostly wrong and its events are unverified.

Technology **[call]**: TypeScript, Vite, a static site, no game engine and no server. Preact for the interface. Vitest for tests, Playwright for a few browser checks.

## Structure

The new game takes over the repo root. Paths below are relative to it.

| Part | Job | Depends on |
|---|---|---|
| `data/board.json` | 460 hexes: terrain, sites, oases, river edges, road links | nothing |
| `data/sections/` | One entry per booklet section: id, title, text, tables, steps, source notes | nothing |
| `data/rulings.json` | Each interpretation: sections affected, what the sources say, what we do, why | nothing |
| `src/engine/` | Pure rules code. Takes a state and a player choice, returns the new state plus log entries. No browser code. | data |
| `src/ui/` | Map, booklet page, dice, status bar, party sheet, log | engine |
| `tools/` | Data checks and an automatic player | data, engine |

### Engine

- The state is one plain JSON object: day, hex, prince, party, possessions, gold, food, caches, which side of a river the party counts as being on, per-hex memory (visited, escaped from, barred, price changes, abandoned temple), timed effects, the stack of sections in progress, the random seed and the log.
- The engine always stops at a **prompt**: choose an option, roll, pick a character, pick a hex, enter an amount. The interface only shows prompts and returns answers.
- Section steps come from a small fixed vocabulary, for example: roll on a table, offer options, go to a section, start combat, add or remove a follower, change gold, food or wounds, move, set a timed effect, end the event, end the day.
- An event that does not fit gets a named custom handler, referenced from its data entry. Handlers use the same prompts and log.
- "Return to the previous section and select another option" (r314-r320) uses the section stack. The failed option is unavailable the second time **[call]**.
- Dice come from a seeded generator stored in the state, so a saved game replays identically and bugs can be reproduced.

### Daily sequence

1. Morning effects (for example a mob after a farm raid).
2. The player picks one legal action from r203. Unavailable actions appear greyed, with the reason.
3. Resolve the action and its events. Ordinary move: one lost check on the terrain being left, then road event if on a road, then terrain event. River crossing (r204e, r205d): lost check on the river line, river event, then one lost check on the terrain being entered, then terrain event. A party lost after crossing stays in its hex but counts as across the river the next day, and the state records this.
4. If north of the Tragoth, check e002.
5. Evening meal (r215, r216), wages, then lodging (r217).
6. End-of-day effects, next day. Day 70 ends the game.

Win and loss are checked whenever the state changes, not only in the evening, because several victories are immediate (for example e152, e161 and e194).

### Data encoding

- Text comes from the retyped rules and events files on the Dwarfstar site. These were typed up by fans, contain typos ("el56", "i309", "4-&"), and already have some errata merged in. Obvious typos are fixed and listed. Where an erratum is not already merged, it is applied to the behaviour and shown beside the text as a marked correction. The owner has no physical copy, so the retyped text is the working source. If scans turn up later, the text gets a proofreading pass against them.
- **Source priority [call]:** a listed ruling, then official errata, then photos or scans of the 1981 print, then the retyped files. Each entry records its source.
- The travel tables follow the photo of the original sheet. Six cells differ from the retyped file: r237 (5: e034, 6: e072), r242 (1 and 2: e072), r245 (2: e112), r250 (6: e112).

## The board

- Source: `map-draft/board.json`, transcribed from the one-piece scan on 2026-12-29. Terrain and roads have had one reading by eye. Rivers were cross-checked by colour detection and continuity.
- Before stage 1 uses it, terrain and roads get a second independent reading, done without looking at the first. Differences go to the owner.
- Hex outlines are computed from the grid formula in `map-draft/lat.py` and drawn as an invisible layer over the scan. Hover shows the hex number, terrain and site name.
- River edges also carry a flow direction for rafting (r213): Tragoth east to west, Nesser north to south, Dienstal Branch into the Nesser, Largos northeast off the board.

## Interface

```
+------------------------+----------------------------+
|                        | e003 Swordsman             |
|   original map         | "You meet a swordsman      |
|   (drag, zoom)         |  adventurer. He is..."     |
|          token         |                            |
|                        | [ Talk ] [ Evade ] [Fight] |
|   legal moves glow     |  roll 4 -> hirelings r339  |
+------------------------+----------------------------+
| Week 2 Day 5 | Gold 84 | Food 9 | Wounds 1/9 | Party |
+-----------------------------------------------------+
```

- **Map:** the original scan, a token for the prince, legal moves highlighted. Choosing a destination shows the lost and event numbers needed before you commit.
- **Booklet:** the current section in full. Its table is shown with the rolled row highlighted. Following a reference turns to that section; a trail shows how you got there.
- **Dice:** the player clicks to roll. A setting rolls automatically for bookkeeping rolls such as desertion checks **[call]**.
- **Combat:** both sides listed with skill, endurance and wounds. The player assigns opponents, with a suggested default. Each strike shows its arithmetic.
- **Party sheet:** followers, mounts, wages, loads, possessions and who owns them. It warns when the party is overloaded and asks what to leave or cache.
- **Evening:** one panel for hunting, food, wages and lodging, showing the cost and the risk of each choice.
- **Log:** the whole journey, grouped by day, each line linked to its section.
- **Look [call]:** taken from the 1981 package: white page, black serif text, purple logo colour, original line art. No fantasy-parchment styling.
- **Accessibility:** fully playable by keyboard, and nothing depends on colour alone. Dice results are also text.

## Rulings needing a decision in the data

Proposed defaults, all listed on the public rulings page **[call]**:

| Issue | Proposed ruling |
|---|---|
| 500 gold victory: the booklet says collect it, raise a force and return, but gives no exact trigger | **Decided by owner 2026-12-29:** you win the moment you are north of the Tragoth with 500 gold, within the 70 days. Going south first is not required. Cached gold and gold given to followers do not count [call] |
| Start table puts Jakor's Keep in 0801; the map draws it in 0901 | Start at the ruins, 0901 |
| r230 result 3 points to e226, which does not exist | e126 |
| Temple audience result 9 points to e250, which does not exist | e150 |
| e005 points to r119; e008 and e049 to e341; r212 to r229 | r319; r341; r228 |
| e076 as corrected by the errata points to r341 (Conversation) for choosing the victim | r343, Victim Selection |
| e112 points to r319 (Hide) for following | r219, Following |
| r221b points to r207 for carrying the Prince | r206, Transport |
| Second lost check when crossing a river: leaving or entering terrain? | Entering, as r205d says |
| Wit & wiles for a returning player (r202) | After a finished game, offer the booklet's adjustment: one lower after a win (optional), one higher after a loss. Otherwise roll. The last result is stored from stage 1. |
| Map prints "0821" on hex 0820 | Treated as 0820 |
| Mixed-terrain hexes | 0618 farmland, 1121 mountains, 1310 desert, 1501 farmland, 1711 hills, 1820 forest, 1910 mountains |
| "Choose what seems most realistic" gaps found while encoding | If the text gives the player a choice, the game asks. Otherwise pick the plainest reading and add a ruling |

Any new ruling that affects winning, dying or a whole class of events is brought to the owner. Smaller ones are made and listed.

## Saving

Automatic save after every prompt, in browser storage, one game in progress plus a history of finished games. Export and import as a file. Saves carry a version number; a save from an incompatible version is refused with a clear message and can still be exported.

## Errors

- Data problems fail the build, not the game: missing sections, unknown steps, tables with gaps, mismatched hexes.
- If the engine hits an unexpected state, the game stops at that point, keeps the last good save, and offers a report file with the seed and choices.

## Testing

- **Data checks:** every reference resolves or has a ruling, every reference's label matches its target's title ("hide" must lead to a Hide section), every table covers its full die range, rivers and roads join adjacent hexes.
- **Rules tests:** scripted dice for each rule, including the booklet's own worked combat example with its erratum.
- **Section tests:** every option and every die result of each encoded section runs to an end.
- **Automatic player:** plays thousands of random games in CI to find dead ends, crashes and impossible states.
- **Source review:** each encoded section is compared with its booklet text by a second reading and ticked off in a checklist.

## Stages

**Stage 1, playable slice.** Second map reading; map, booklet, dice, status bar, party and log on desktop; travel, lost checks, rivers, roads, rest, food, starvation, lodging, hiring, combat, escape, treasure, r300-r343, victory by gold, death and day 70; basic automatic save. Events: e001-e008, e018, e022, e050, e051, e052, e075, e078, e079, e128. A section that is not encoded yet shows its text and a by-hand panel: adjust gold, food, wounds, party, possessions, position and day, or start a fight with enemies you enter. News, audiences, offerings and ruins searches roll on their real tables and use the same panel for results. With these events, travel lands on an encoded event about 55-67% of the time on roads, countryside and farmland, and 25-50% elsewhere. The owner plays this and decides whether to go on.

**Stage 2, the whole game.** All remaining sections, possessions, flying, rafting, caches, audiences, offerings, ruins and other victories. By-hand adjustment is removed.

**Stage 3, ready for others.** First-game guide, phone layout, rulings page, export and import, finished-game history, credits and permission notice. Public launch only after the copyright decision.

Each stage gets its own implementation plan.

## Left to the builder

File layout inside each part, component structure, the exact step vocabulary, animation, map image compression, and the order of encoding in stage 2.
