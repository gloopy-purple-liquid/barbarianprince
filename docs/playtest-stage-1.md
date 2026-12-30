# Stage 1 playtest

Run `npm ci && npm run dev` and open the address it prints. Your game saves itself in the browser. Add `?seed=5` to the address to get the same dice every time.

## What the game plays

Everything: every event, rafting, flying, audiences, secrets, caches and special possessions. [The checklist](section-checklist.md) lists every section.

"Fix something by hand", a small link on the morning screen, opens a panel to put a mistake right.

Games saved with an earlier version cannot be continued.

## What to look for

1. Does it feel like sitting at the table with the map and booklets?
2. Is anything slow or fiddly? Too many clicks, too many dice, too much text?
3. Did the game do anything the booklet would not?
4. Is it always clear what your choices are and why something happened?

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

- An event met while lost uses the terrain of the hex you left (r205, e007).
- A second day of rain skips anyone who already has a cold (e079).
- In towns, mounts are fed all or none (r216).
