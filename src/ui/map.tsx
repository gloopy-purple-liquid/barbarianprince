import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { allHexes, hexCenter, hexInfo, hexPolygon } from '../engine/board.ts';
import type { HexId } from '../engine/types.ts';
import { caravan } from './opening.ts';
import { marks, PIECES, type Piece } from './marks.ts';
import { act, keyOpen, now, showKey, target } from './store.ts';

const W = 2720, H = 3259, NEAR = 1100;
interface View { x: number; y: number; w: number }
export const hexTitle = (h: HexId) => { const { name, terrain, oasis } = hexInfo(h); return `${h} ${name ? name + ', ' : ''}${terrain}${oasis ? ', oasis' : ''}`; };
const points = (h: HexId) => hexPolygon(h).map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
const shapes = allHexes.map(id => ({ id, points: points(id) }));

/** How wide each picture is on the map, and how far its middle is above the foot of the model. The tall ones were taken from further away, so that all bases come out alike. */
const tall = (p: Piece) => ['elf-town', 'elf-castle', 'wizard-tower'].includes(p);
const shape = (p: Piece) => p === 'chest' ? { w: 116, h: 103, up: 18 } : p === 'raft' ? { w: 104, h: 104, up: 8 } : tall(p) ? { w: 160, h: 160, up: 48 } : { w: 130, h: 130, up: 36 };
/** A model on the map, with its foot at the origin. */
const Model = ({ piece }: { piece: Piece }) => { const { w, h, up } = shape(piece); return <image href={`minis/${piece}.webp`} x={-w / 2} y={-h / 2 - up} width={w} height={h} />; };
/** Where they stand in their hex: in the middle, or together, or behind the Prince. */
const SPOTS: [number, number, number][][] = [[[0, 14, 1]], [[-34, 2, .72], [32, 24, .72]], [[-38, -4, .6], [38, -4, .6], [0, 32, .6]]];
const BEHIND: [number, number, number][] = [[-46, -4, .62], [46, -8, .62], [-46, 40, .5]];
/** The key printed at the edge of the map, cut into pieces: where each picture is in map.webp, and what it means. */
const KEY: [string, number, number, number, number][] = [
  ['Temple', 30, 822, 205, 116], ['Ruins', 30, 986, 205, 64], ['Castle', 60, 1115, 165, 104], ['Town', 35, 1272, 170, 34], ['Road', 28, 1359, 205, 36], ['River', 28, 1438, 205, 70], ['Oasis', 58, 1522, 52, 50],
  ['Countryside', 40, 1576, 176, 160], ['Farmland', 40, 1784, 176, 160], ['Forest', 40, 1998, 176, 160], ['Hills', 40, 2214, 176, 160], ['Mountains', 40, 2426, 176, 160], ['Desert', 40, 2638, 176, 160], ['Swamp', 40, 2860, 176, 160],
];
function MapKey({ yours }: { yours: Piece[] }) {
  return <div class="map-key" id="map-key" role="region" aria-label="Map key">
    {KEY.map(([name, x, y, w, h]) => <figure><svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><svg width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`}><image href="map.webp" width={W} height={H} /></svg></svg><figcaption>{name}</figcaption></figure>)}
    {yours.map(p => <figure><img src={`minis/${p}.webp`} alt="" /><figcaption>{PIECES[p]}</figcaption></figure>)}
  </div>;
}

/** In step with how far the wheel or fingers moved. A pinch arrives as small steps with ctrlKey set. */
function wheelZoom(e: WheelEvent): number {
  const pixels = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  return Math.exp(Math.max(-60, Math.min(60, pixels)) * (e.ctrlKey ? 0.008 : 0.0015));
}

export function MapView() {
  const { state, prompt, promptNo, review } = now.value!, box = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, w: NEAR });
  const [hover, setHover] = useState<HexId | null>(null);
  const drag = useRef<{ x: number; y: number; view: View; moved: boolean } | null>(null);
  /** Until the caravan stops you are nowhere yet, so the whole map is shown. */
  const arrived = caravan(state) !== undefined;
  /** The caravan is on its way: true only right after the roll, and never for those who asked for less motion. */
  const [trip, setTrip] = useState(false), before = useRef(arrived), wagon = useRef<SVGGElement>(null), piece = useRef<SVGGElement>(null), stood = useRef<HexId | null>(null);
  /** The hex last clicked at this prompt. Keyboard focus also marks a hex, but only a click counts here. */
  const clicked = useRef('');
  const legal = prompt.kind === 'hex' && !review ? prompt.hexes : [];
  /** The caravan or a change of size can still report in when the map has just been taken away. */
  const size = () => { const r = box.current?.getBoundingClientRect(); return { w: r?.width || 1, h: r?.height || 1 }; };
  const clamp = (v: View): View => {
    const { w: bw, h: bh } = size(), w = Math.min(Math.max(v.w, 400), Math.max(W, H * bw / bh)), h = w * bh / bw;
    // A strip above the map, so that the buttons need not cover the top row of hexes.
    const hold = (p: number, len: number, full: number, before = 0) => (len >= full ? (full - len) / 2 : Math.min(Math.max(p, -before), full - len));
    return { w, x: hold(v.x, w, W), y: hold(v.y, h, H, 72 * w / bw) };
  };
  const centre = (h: HexId, w = view.w) => { const [cx, cy] = hexCenter(h), { w: bw, h: bh } = size(); setView(clamp({ w, x: cx - w / 2, y: cy - w * bh / bw / 2 })); };
  // Works from the latest view, because several wheel events can arrive before the next drawing.
  const zoom = (by: number, at?: { x: number; y: number }) => setView(view => {
    const { w: bw, h: bh } = size(), p = at ?? { x: bw / 2, y: bh / 2 }, w = clamp({ ...view, w: view.w * by }).w, k = 1 / bw;
    return clamp({ w, x: view.x + p.x * k * (view.w - w), y: view.y + p.y * k * (view.w - w) });
  });
  // Back to the Prince when he moves, and when it is time to choose where to go.
  useEffect(() => { if (arrived) centre(state.hex); }, [state.hex, prompt.kind === 'hex']);
  useEffect(() => {
    const leaving = arrived && !before.current && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    before.current = arrived;
    // The road there lies on the table, north of the board, so for this once the view reaches past the edge.
    if (leaving) { const [x, y] = hexCenter(state.hex), { w: bw, h: bh } = size(), h = 1500 * bh / bw; setView({ w: 1500, x: x - 750 + (x < W / 2 ? 260 : -260), y: y - h * .52 }); }
    else if (!arrived) setView(clamp({ x: 0, y: 0, w: W }));
    else centre(state.hex, NEAR);
    setTrip(leaving);
  }, [arrived]);
  // The piece is picked up and set down in the next hex. A longer way is not a move, but a new place to stand.
  useEffect(() => {
    const from = stood.current, el = piece.current;
    stood.current = arrived && !trip ? state.hex : null;
    if (!from || !el || from === state.hex || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const [x, y] = hexCenter(state.hex), [fx, fy] = hexCenter(from);
    if (Math.hypot(x - fx, y - fy) > 500) return;
    const at = (k: number, up: number) => ({ transform: `translate(${(fx - x) * (1 - k)}px, ${(fy - y) * (1 - k) - up}px)` });
    const hop = el.animate([at(0, 0), at(.15, 45), at(.85, 45), at(1, 0)], { duration: 650, easing: 'ease-in-out' });
    return () => hop.cancel();
  }, [state.hex, arrived, trip]);
  // Down from the north, out of the lost kingdom (e001), over the edge of the board, and then a closer look at where you got off. Set up before it is drawn, or it would flash up in the corner first.
  useLayoutEffect(() => {
    const el = wagon.current;
    if (!trip || !el) return;
    const [x, y] = hexCenter(state.hex), side = x < W / 2 ? 1 : -1;
    const drive = el.animate([{ transform: `translate(${x + side * 1050}px, ${y - 760}px)` }, { transform: `translate(${x}px, ${y}px)` }], { duration: 3200, easing: 'cubic-bezier(.3, .3, .4, 1)', fill: 'forwards' });
    drive.onfinish = () => { setTrip(false); centre(state.hex, NEAR); };
    return () => drive.cancel();
  }, [trip]);
  // The map changes size with the window, and on a phone also when it is time to choose where to go.
  useEffect(() => {
    let was = size();
    const watch = new ResizeObserver(() => { const is = size(); if (is.w === was.w && is.h === was.h) return; const old = was; was = is; setView(v => clamp({ ...v, y: v.y + v.w * (old.h / old.w - is.h / is.w) / 2 })); });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoom(wheelZoom(e), { x: e.clientX - r.left, y: e.clientY - r.top }); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  const { w: bw, h: bh } = box.current ? size() : { w: 780, h: 700 };
  const shown = hover ?? target.value, info = shown && legal.find(l => l.id === shown);
  const signs = marks(state).sort((a, b) => hexCenter(a.hex)[1] - hexCenter(b.hex)[1]);
  const notesAt = (h: HexId) => signs.find(m => m.hex === h)?.notes.map(n => `; ${n}`).join('') ?? '';
  const [tx, ty] = hexCenter(state.hex), raft = state.raft && [0, 1].map(k => (hexCenter(state.raft![0])[k] + hexCenter(state.raft![1])[k]) / 2);
  /** The first click picks a hex, the second sets out. */
  const pick = (id: HexId, e: Event) => {
    if (clicked.current === promptNo + id) act(promptNo, id, e);
    else { clicked.current = promptNo + id; target.value = id; }
  };

  return (
    <section class="map" aria-label="Map">
      <svg ref={box} viewBox={`${view.x} ${view.y} ${view.w} ${view.w * bh / bw}`}
        onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY, view, moved: false }; }}
        onPointerMove={e => {
          const d = drag.current;
          if (!d || !(e.buttons & 1)) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (!d.moved && Math.hypot(dx, dy) < 5) return;
          d.moved = true;
          const k = d.view.w / size().w;
          setView(clamp({ w: d.view.w, x: d.view.x - dx * k, y: d.view.y - dy * k }));
        }}
        onPointerLeave={() => setHover(null)}>
        <g aria-hidden="true">{[34, 22, 11].map(d => <rect x={d * .3 - d / 2} y={d * .9 - d / 2} width={W + d} height={H + d} rx={d} fill="#000" opacity=".22" />)}</g>
        <image href="map.webp" width={W} height={H} />
        {shapes.map(s => {
          const l = legal.find(l => l.id === s.id);
          return (
            <polygon key={s.id} points={s.points} class={l ? (target.value === s.id ? 'legal picked' : 'legal') : 'hex'}
              onPointerEnter={() => setHover(s.id)}
              {...(l ? {
                'data-legal': s.id, tabIndex: 0, role: 'button', 'aria-label': `Travel to ${hexTitle(s.id)}${notesAt(s.id)}`,
                onFocus: () => { target.value = s.id; }, onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(promptNo, s.id); } },
                onMouseDown: (e: MouseEvent) => e.preventDefault(), onClick: (e: MouseEvent) => { if (!drag.current?.moved) pick(s.id, e); },
              } : {})}><title>{hexTitle(s.id)}{notesAt(s.id)}</title></polygon>
          );
        })}
        {signs.map(m => {
          const [x, y] = hexCenter(m.hex), here = arrived && m.hex === state.hex, pieces = m.pieces.slice(0, 3), spots = here ? BEHIND : SPOTS[pieces.length - 1];
          return <g class="mark" key={m.hex} data-testid="mark" data-hex={m.hex} data-pieces={m.pieces.join(' ')} role="img" aria-label={`${m.hex}: ${m.notes.join('; ')}`}>
            {pieces.map((p, i) => [p, spots[i]] as const).sort((a, b) => a[1][1] - b[1][1]).map(([p, [dx, dy, k]]) => <g key={p} transform={`translate(${x + dx} ${y + dy}) scale(${k})`}><g class="set-down"><Model piece={p} /></g></g>)}
            {m.gold > 0 && !here && <text x={x} y={y + 56}>{m.gold} gold</text>}
          </g>;
        })}
        {raft && <g class="mark" key={raft.join()} data-testid="raft" role="img" aria-label="Your raft" transform={`translate(${raft[0]} ${raft[1]})`}><g class="set-down"><Model piece="raft" /></g></g>}
        {trip && <g ref={wagon} class="wagon" data-testid="wagon" aria-hidden="true"><g class="jolt"><image href={`minis/caravan-${hexCenter(state.hex)[0] < W / 2 ? 'left' : 'right'}.webp`} x={-239} y={-259} width={478} height={418} /></g></g>}
        {arrived && !trip && <g class="token" data-testid="token" data-hex={state.hex} transform={`translate(${tx} ${ty})`} role="img" aria-label={`You are in ${hexTitle(state.hex)}`}>
          <g ref={piece}><image href="minis/prince.webp" x={-90} y={-133} width={180} height={180} /></g>
        </g>}
      </svg>
      <div class="map-info" data-testid="hex-info">
        {shown ? <>{hexTitle(shown)}{notesAt(shown)}{info && info.event > 0 && <strong> {info.lost === null ? (info.note ?? 'Road: you cannot get lost') : `Lost ${info.lost}+`}, Event {info.event}+</strong>}</> : trip ? 'The caravan is on its way' : arrived ? `You are in ${hexTitle(state.hex)}${notesAt(state.hex)}` : 'The caravan has not stopped yet'}
      </div>
      {keyOpen.value && <MapKey yours={[...new Set([...signs.flatMap(m => m.pieces), ...(raft ? ['raft' as const] : [])])]} />}
      <div class="map-tools">
        <button aria-expanded={keyOpen.value} aria-controls="map-key" onClick={() => showKey(!keyOpen.value)}>Key</button>
        <button onClick={() => zoom(1 / 1.3)} aria-label="Zoom in">+</button>
        <button onClick={() => zoom(1.3)} aria-label="Zoom out">−</button>
        <button disabled={!arrived} onClick={() => centre(state.hex, NEAR)}>Find me</button>
      </div>
    </section>
  );
}
