import { useEffect, useRef, useState } from 'preact/hooks';
import { allHexes, hexCenter, hexInfo, hexPolygon } from '../engine/board.ts';
import type { HexId } from '../engine/types.ts';
import { caravan } from './opening.ts';
import { marks, type Sign } from './marks.ts';
import { act, keyOpen, now, showKey, target } from './store.ts';

const W = 2720, H = 3259, NEAR = 1100;
interface View { x: number; y: number; w: number }
export const hexTitle = (h: HexId) => { const { name, terrain, oasis } = hexInfo(h); return `${h} ${name ? name + ', ' : ''}${terrain}${oasis ? ', oasis' : ''}`; };
const points = (h: HexId) => hexPolygon(h).map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
const shapes = allHexes.map(id => ({ id, points: points(id) }));

const SIGNS: Record<Sign, string> = { cache: 'M-20 -8 H20 V18 H-20 Z M-20 -8 Q0 -30 20 -8 M0 -2 V8', clue: 'M-16 -16 L16 16 M16 -16 L-16 16', place: 'M-18 18 V-6 L0 -22 L18 -6 V18 Z', barred: 'M-18 0 A18 18 0 1 1 18 0 A18 18 0 1 1 -18 0 M-13 -13 L13 13' };
/** The key printed at the edge of the map, cut into pieces: where each picture is in map.webp, and what it means. */
const KEY: [string, number, number, number, number][] = [
  ['Temple', 30, 822, 205, 116], ['Ruins', 30, 986, 205, 64], ['Castle', 60, 1115, 165, 104], ['Town', 35, 1272, 170, 34], ['Road', 28, 1359, 205, 36], ['River', 28, 1438, 205, 70], ['Oasis', 58, 1522, 52, 50],
  ['Countryside', 40, 1576, 176, 160], ['Farmland', 40, 1784, 176, 160], ['Forest', 40, 1998, 176, 160], ['Hills', 40, 2214, 176, 160], ['Mountains', 40, 2426, 176, 160], ['Desert', 40, 2638, 176, 160], ['Swamp', 40, 2860, 176, 160],
];
function MapKey({ signs }: { signs: Set<Sign> }) {
  const yours: [Sign, string][] = [['cache', 'Your cache'], ['clue', 'Something to look for'], ['place', 'A place you found'], ['barred', 'No way back']];
  return <div class="map-key" id="map-key" role="region" aria-label="Map key">
    {KEY.map(([name, x, y, w, h]) => <figure><svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><svg width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`}><image href="map.webp" width={W} height={H} /></svg></svg><figcaption>{name}</figcaption></figure>)}
    {yours.filter(([s]) => signs.has(s)).map(([s, name]) => <figure><svg viewBox="-40 -40 80 80" aria-hidden="true"><g class="mark"><circle r="34" /><path d={SIGNS[s]} /></g></svg><figcaption>{name}</figcaption></figure>)}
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
  const [trip, setTrip] = useState(false), before = useRef(arrived), wagon = useRef<SVGGElement>(null);
  /** The hex last clicked at this prompt. Keyboard focus also marks a hex, but only a click counts here. */
  const clicked = useRef('');
  const legal = prompt.kind === 'hex' && !review ? prompt.hexes : [];
  const size = () => { const r = box.current!.getBoundingClientRect(); return { w: r.width || 1, h: r.height || 1 }; };
  const clamp = (v: View): View => {
    const { w: bw, h: bh } = size(), w = Math.min(Math.max(v.w, 400), Math.max(W, H * bw / bh)), h = w * bh / bw;
    // A strip above the map, so that the buttons need not cover the top row of hexes.
    const hold = (p: number, len: number, full: number, before = 0) => (len >= full ? (full - len) / 2 : Math.min(Math.max(p, -before), full - len));
    return { w, x: hold(v.x, w, W), y: hold(v.y, h, H, 60 * w / bw) };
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
    if (!arrived || leaving) setView(clamp({ x: 0, y: 0, w: W }));
    else centre(state.hex, NEAR);
    setTrip(leaving);
  }, [arrived]);
  // In from the far side along the border, and then a closer look at where you got off.
  useEffect(() => {
    const el = wagon.current;
    if (!trip || !el) return;
    const [x, y] = hexCenter(state.hex), from = x < W / 2 ? W + 150 : -150;
    const drive = el.animate([{ transform: `translate(${from}px, 700px)` }, { transform: `translate(${(from + x) / 2}px, 560px)` }, { transform: `translate(${x}px, ${y}px)` }], { duration: 2800, easing: 'ease-in-out', fill: 'forwards' });
    drive.onfinish = () => { setTrip(false); centre(state.hex, NEAR); };
    return () => drive.cancel();
  }, [trip]);
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoom(wheelZoom(e), { x: e.clientX - r.left, y: e.clientY - r.top }); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  const { w: bw, h: bh } = box.current ? size() : { w: 780, h: 700 };
  const shown = hover ?? target.value, signs = marks(state), notesAt = (h: HexId) => signs.find(m => m.hex === h)?.notes.map(n => `; ${n}`).join('') ?? '', info = shown && legal.find(l => l.id === shown);
  const [tx, ty] = hexCenter(state.hex);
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
          // Always inside its own hex: in the middle, or small beside the Prince when he stands there.
          const [x, y] = hexCenter(m.hex), here = arrived && m.hex === state.hex;
          return <g class="mark" data-testid="mark" data-hex={m.hex} data-sign={m.sign} role="img" aria-label={`${m.hex}: ${m.notes.join('; ')}`}>
            <polygon points={points(m.hex)} />
            <g transform={here ? `translate(${x - 48} ${y + 2}) scale(.55)` : `translate(${x} ${y + (m.gold ? 2 : 12)}) scale(.75)`}><circle r="34" /><path d={SIGNS[m.sign]} /></g>
            {m.gold > 0 && !here && <text x={x} y={y + 50}>{m.gold} gold</text>}
          </g>;
        })}
        {trip && <g ref={wagon} class="wagon" data-testid="wagon" aria-hidden="true"><g transform={`scale(${state.hex && hexCenter(state.hex)[0] < W / 2 ? 2.6 : -2.6} 2.6)`}>
          <path class="cover" d="M-30 6 C-36 -34 36 -34 30 6 Z M-12 -22 V6 M12 -22 V6" /><path class="box" d="M-34 6 H34 L28 20 H-28 Z M-34 10 L-58 16" />
          {[-18, 18].map(x => <g transform={`translate(${x} 22)`}><g class="wheel"><circle r="10" /><path d="M-10 0 H10 M0 -10 V10" /></g></g>)}</g></g>}
        {arrived && !trip && <g class="token" data-testid="token" data-hex={state.hex} transform={`translate(${tx} ${ty + 14})`} aria-label={`You are in ${hexTitle(state.hex)}`}>
          <path d="M-30 -30 H30 V6 C30 28 12 40 0 48 C-12 40 -30 28 -30 6 Z" />
          <path class="sword" d="M0 -22 V30 M-13 -8 H13" />
        </g>}
      </svg>
      <div class="map-info" data-testid="hex-info">
        {shown ? <>{hexTitle(shown)}{notesAt(shown)}{info && info.event > 0 && <strong> {info.lost === null ? (info.note ?? 'Road: you cannot get lost') : `Lost ${info.lost}+`}, Event {info.event}+</strong>}</> : trip ? 'The caravan is on its way' : arrived ? `You are in ${hexTitle(state.hex)}${notesAt(state.hex)}` : 'The caravan has not stopped yet'}
      </div>
      {keyOpen.value && <MapKey signs={new Set(signs.map(m => m.sign))} />}
      <div class="map-tools">
        <button aria-expanded={keyOpen.value} aria-controls="map-key" onClick={() => showKey(!keyOpen.value)}>Key</button>
        <button onClick={() => zoom(1 / 1.3)} aria-label="Zoom in">+</button>
        <button onClick={() => zoom(1.3)} aria-label="Zoom out">−</button>
        <button disabled={!arrived} onClick={() => centre(state.hex, NEAR)}>Find me</button>
      </div>
    </section>
  );
}
