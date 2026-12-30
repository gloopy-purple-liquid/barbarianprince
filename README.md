# Barbarian Prince, digital edition

A free browser version of **Barbarian Prince**, the 1981 solo board game by Arnold Hendrick. It uses the original map and the booklet's own wording. The computer turns the pages, looks up the tables and does the arithmetic.

**Status:** in development. See `docs/superpowers/specs/` for the design.

## Running it

Needs Node 24 or newer.

```
npm ci
npm run dev
```

`npm run check` runs the type check and tests.

## Where the rules come from

- `sources/` holds the original files. `data/sections/` is generated from them by `npm run import-text`.
- `data/text-fixes.json` lists every typing error corrected in the retyped booklets.
- `data/errata.json` lists the official errata.
- `data/rulings.json` lists every place where the booklet is unclear or contradicts itself, and what this version does.

## Copyright

Barbarian Prince is copyright © 1981 Heritage USA and remains the sole copyright of Reaper Miniatures. This is a free, unofficial fan project, not affiliated with or endorsed by Reaper. The permission notice for the original files is in [sources/NOTICE.md](sources/NOTICE.md).
