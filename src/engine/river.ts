// The rivers as hexsides with a direction of flow, for rafting (r213).
import { board, hexPolygon } from './board.ts';
import type { HexId } from './types.ts';

export type Side = [HexId, HexId];
interface Reach { side: Side; from: number; to: number }

const corners: [number, number][] = [];
function corner(p: [number, number]): number {
  const i = corners.findIndex(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 8);
  return i >= 0 ? i : corners.push(p) - 1;
}
const edges = board.rivers.map(side => {
  const [a, b] = side.map(h => hexPolygon(h).map(corner));
  return { side, ends: a.filter(c => b.includes(c)) };
});
const at = (c: number) => edges.filter(e => e.ends.includes(c));
const edge = (a: HexId, b: HexId) => edges.find(e => e.side.includes(a) && e.side.includes(b))!;
const other = (e: (typeof edges)[number], c: number) => e.ends[0] === c ? e.ends[1] : e.ends[0];
/** The end of a hexside where nothing joins it. */
const tip = (e: (typeof edges)[number]) => e.ends.find(c => at(c).length === 1)!;

const reaches: Reach[] = [];
const done = new Set<(typeof edges)[number]>();
/** Follow the water away from a source. A tributary stops where it runs into another river. */
function flow(start: number, tributary = false) {
  const queue = [start], seen = new Set(queue);
  for (const c of queue) {
    if (tributary && c !== start && at(c).length > 2) return;
    for (const e of at(c)) {
      if (done.has(e)) continue;
      done.add(e);
      const to = other(e, c);
      reaches.push({ side: e.side, from: c, to });
      if (!seen.has(to)) { seen.add(to); queue.push(to); }
    }
  }
}
flow(tip(edge('1517', '1518')), true); // the Dienstal Branch, from the marsh into the Nesser
flow(tip(edge('2001', '2002'))); // the Tragoth, and the Nesser that leaves it
flow(tip(edge('1301', '1401'))); // the Tragoth again, after a loop above the edge of the map
flow(tip(edge('1716', '1815'))); // the Largos, to the northeast

const same = (a: Side, b: Side) => a.includes(b[0]) && a.includes(b[1]);
const LOOP: [Side, Side] = [['1401', '1501'], ['1301', '1401']];
/** The hexsides a raft reaches next, going with the river or against it. */
export function next(side: Side, down: boolean): Side[] {
  if (same(side, LOOP[down ? 0 : 1])) return [LOOP[down ? 1 : 0]];
  const r = reaches.find(r => same(r.side, side));
  return r ? reaches.filter(n => n !== r && (down ? n.from === r.to : n.to === r.from)).map(n => n.side) : [];
}
export const riverSides = (h: HexId): Side[] => board.rivers.filter(s => s.includes(h));
export const sides = reaches.map(r => r.side);
