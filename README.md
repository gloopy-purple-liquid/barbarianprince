# Barbarian Prince, digital edition

A free browser version of **Barbarian Prince**, the 1981 solo board game by Arnold Hendrick. It uses the original map and the booklet's own wording. The computer turns the pages, looks up the tables and does the arithmetic.

**Play it: [barbarianprince.purple-liquid.com](https://barbarianprince.purple-liquid.com/)**

**Status:** playable from start to finish. Every event in the booklet runs by itself; see [the checklist](docs/section-checklist.md) and [the playtest page](docs/playtest-stage-1.md).

## Running it

Needs Node 24 or newer.

```
npm ci
npm run dev
```

| Command | What it does |
|---|---|
| `npm run check` | Type check, data check and tests |
| `npm run e2e` | Browser tests (first run `npx playwright install chromium-headless-shell`) |
| `npm run autoplay -- 5000` | Plays 5,000 random games and checks the state after every choice |
| `npm run stress -- 50` | Drops 50 varied parties into every event and plays on |
| `npm run build` | Builds the site into `dist/`. Set `SITE_URL` if it will have another address, so that shared links show a picture |

## Hosting

The site is plain files, served by a Cloudflare Worker (`wrangler.jsonc`). Cloudflare runs `npm run build` and publishes `dist` after every change to `main`. `public/_headers` sets the security headers and caching there.

`functions/api/record.ts` stores one line for each game started, game ended and error on the page, in Cloudflare's Analytics Engine. It needs a binding: in the Pages project, Settings > Bindings > Add > Analytics engine, with the variable name `RECORDS` and the dataset `barbarian_prince`, and then a new deployment. Without it nothing is stored. The columns are:

| Column | Holds |
| --- | --- |
| `blob1` | `start`, `end` or `crash` |
| `blob2` | version of the rules |
| `blob3` | how the game ended, or the error |
| `blob4`, `blob5` | the last event, and who struck the last blow |
| `blob6`, `blob7` | where in the code it broke, and the choices made |
| `double1` to `double4` | seed, day, won (1 or 0), gold |

For example, what ends most games:

```sql
SELECT blob3 AS ending, blob4 AS event, blob5 AS killer, SUM(_sample_interval) AS games
FROM barbarian_prince WHERE blob1 = 'end' GROUP BY ending, event, killer ORDER BY games DESC LIMIT 20
```

## Where the rules come from

- `tools/minis/` holds the miniatures and the dice, sculpted as formulas after the box cover and the metal figure that came with the game. `npm run minis` renders them to `public/minis/`.
- `tools/table.mjs` draws the wooden table, and `tools/share.mjs` makes the picture for shared links and the browser icon.
- The skull shown when you lose is rendered by `tools/minis/skull.mjs` from "Skull - Realistic" in Blender Studio's Human Base Meshes (Dan Ulrich, Paul Kotelevets, Tonatiuh de San Julián, Julien Kaspar), which is public domain (CC0).
- `sources/` holds the original files. `data/sections/` is generated from them by `npm run import-text`.
- `data/text-fixes.json` lists every typing error corrected in the retyped booklets.
- `data/errata.json` lists the official errata.
- `data/rulings.json` lists every place where the booklet is unclear or contradicts itself, and what this version does.

## Copyright

Barbarian Prince is copyright © 1981 Heritage USA and remains the sole copyright of Reaper Miniatures. This is a free, unofficial fan project, not affiliated with or endorsed by Reaper. The permission notice for the original files is in [sources/NOTICE.md](sources/NOTICE.md).
