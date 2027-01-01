import data from '../../data/board.json' with { type: 'json' };
import { DIRS, type Dir, type HexId, type Site, type Terrain } from './types.ts';

export interface HexInfo { terrain: Terrain; site?: Site; name?: string; oasis?: boolean }
export const board = data as unknown as { hexes: Record<HexId, HexInfo>; rivers: [HexId, HexId][]; roads: [HexId, HexId][] };

export const allHexes: HexId[] = Object.keys(board.hexes).sort();
export const hexInfo = (h: HexId): HexInfo => {
  const info = board.hexes[h];
  if (!info) throw new Error(`no hex ${h}`);
  return info;
};
export const isSettlement = (h: HexId) => ['town', 'castle', 'temple'].includes(hexInfo(h).site ?? '');

const col = (h: HexId) => +h.slice(0, 2), row = (h: HexId) => +h.slice(2);
const make = (c: number, r: number): HexId => String(c).padStart(2, '0') + String(r).padStart(2, '0');

/** Even columns sit half a hex lower than odd ones. */
export function neighbor(h: HexId, d: Dir): HexId | null {
  const c = col(h), r = row(h), up = c % 2 ? r - 1 : r, down = c % 2 ? r : r + 1;
  const n = { N: make(c, r - 1), S: make(c, r + 1), NE: make(c + 1, up), SE: make(c + 1, down), NW: make(c - 1, up), SW: make(c - 1, down) }[d];
  return n in board.hexes ? n : null;
}
export const neighbors = (h: HexId) => DIRS.map(d => neighbor(h, d)).filter(n => n !== null);
export const dirBetween = (a: HexId, b: HexId): Dir | null => DIRS.find(d => neighbor(a, d) === b) ?? null;

const key = (a: HexId, b: HexId) => (a < b ? a + b : b + a);
const rivers = new Set(board.rivers.map(([a, b]) => key(a, b)));
const roads = new Set(board.roads.map(([a, b]) => key(a, b)));
export const riverBetween = (a: HexId, b: HexId) => rivers.has(key(a, b));
export const roadBetween = (a: HexId, b: HexId) => roads.has(key(a, b));

export function distance(a: HexId, b: HexId): number {
  const cube = (h: HexId) => { const q = col(h), r = row(h) - Math.ceil(q / 2); return [q, r, -q - r]; };
  const [p, q] = [cube(a), cube(b)];
  return Math.max(...p.map((v, i) => Math.abs(v - q[i])));
}

/** All the towns, castles or temples on the map. */
export const allSites = (site: Site) => allHexes.filter(h => hexInfo(h).site === site);
/** Ties go to the first, which is the lowest hex number in the lists here. */
export const nearest = (from: HexId, hexes: HexId[]) => hexes.reduce((a, b) => (distance(from, b) < distance(from, a) ? b : a));
const printed = allHexes.filter(isSettlement);
/** The nearest of these, or of those on the map. */
export function nearestSettlement(h: HexId, settlements = printed) {
  const id = nearest(h, settlements);
  return { id, distance: distance(h, id) };
}

/** Everything reachable from Ogon or Weshor without crossing a river. */
const north = new Set<HexId>(['0101', '1501']);
for (const h of north) for (const n of neighbors(h)) if (!riverBetween(h, n)) north.add(n);
export const isNorth = (h: HexId) => north.has(h);

/** Hex centre in pixels of the map scan, measured from the printed grid. */
export function hexCenter(h: HexId): [number, number] {
  const c = col(h), r = row(h);
  return [425 + 122.05 * (c - 2), 137 - 0.53 * (c - 1) + 141 * (r - 2) + 70.5 + (c % 2 ? 0 : 70.5)];
}
export function hexPolygon(h: HexId): [number, number][] {
  const [x, y] = hexCenter(h), R = 81.4, half = 70.5;
  return [[x - R / 2, y - half], [x + R / 2, y - half], [x + R, y], [x + R / 2, y + half], [x - R / 2, y + half], [x - R, y]];
}
