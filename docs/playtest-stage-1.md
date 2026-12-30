# Stage 1 playtest

Run `npm ci && npm run dev` and open the address it prints. Your game saves itself in the browser. Add `?seed=5` to the address to get the same dice every time.

## What the game plays by itself

- Days, travel, getting lost, rivers and roads
- Hunting, food, starvation, wages, rooms and stables
- Combat, wounds, rest, escape and hiding
- Every encounter reference from r300 to r343
- News, hiring and offerings; the rolls for audiences and ruins
- These events: e002 to e008, e018, e022, e050, e051, e052, e075, e078, e079, e128

## What you play by hand

Every other event, rafting, flying, and what you find in a cache. The booklet page opens with a panel: read the text, roll the loose dice, and enter what happened. [The checklist](section-checklist.md) lists every section.

The morning choice "Use a possession or change something by hand" opens the same panel. Use it for potions, or to put right a mistake.

## What to look for

1. Does it feel like sitting at the table with the map and booklets?
2. Is anything slow or fiddly? Too many clicks, too many dice, too much text?
3. Did the game do anything the booklet would not?
4. Which events played by hand came up most? Those should be automated first in stage 2.

If something goes wrong, use "Download save" in the message, or note the seed and the day.

## Readings to confirm

Where the booklet is unclear or contradicts itself, `data/rulings.json` records what the game does. Most are also in a folded note under their section. These matter most:

| Ruling | What the game does |
|---|---|
| win-500 | You win the moment you are north of the Tragoth with 500 gold (your decision) |
| enemy-choice | You choose who each enemy strikes when your side is larger |
| rout-loot | After a rout you still loot the dead |
| dead-mounts | You take the mounts of enemies you kill |
| e007-bomb | An elf magician who surprises you can kill the Prince outright with his gas bomb |
| both-down | A fight where everyone is unconscious simply ends |

## Known gaps

The review of 2026-12-29 found these. They are left for stage 2.

- Gold you shared with a looter is not recovered if you later kill them (r225).
- The possessions of a follower who dies are lost.
- You can escape into a hex you may never return to (r209, r212).
- The guild may bar the wrong hex if you flee from a fight over its gold (r209).
- A party on winged mounts cannot escape over a river (r218).
- An event met while lost uses the terrain of the hex you left (r205, e007).
- A second day of rain skips anyone who already has a cold (e079).
- In towns, mounts are fed all or none (r216).
- Escaping a fight started from the morning by-hand panel still leaves a full action that day.
- A true love you were parted from does not search for you and return (r228).
