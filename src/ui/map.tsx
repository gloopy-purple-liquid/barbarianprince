import { useEffect, useRef, useState } from 'preact/hooks';
import { allHexes, hexCenter, hexInfo, hexPolygon } from '../engine/board.ts';
import type { HexId } from '../engine/types.ts';
import { caravan } from './opening.ts';
import { act, now, target } from './store.ts';

const W = 2720, H = 3259, NEAR = 1100;
interface View { x: number; y: number; w: number }
export const hexTitle = (h: HexId) => { const { name, terrain, oasis } = hexInfo(h); return `${h} ${name ? name + ', ' : ''}${terrain}${oasis ? ', oasis' : ''}`; };
const points = (h: HexId) => hexPolygon(h).map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
const shapes = allHexes.map(id => ({ id, points: points(id) }));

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
  /** The hex last clicked at this prompt. Keyboard focus also marks a hex, but only a click counts here. */
  const clicked = useRef('');
  const legal = prompt.kind === 'hex' && !review ? prompt.hexes : [];
  const size = () => { const r = box.current!.getBoundingClientRect(); return { w: r.width || 1, h: r.height || 1 }; };
  const clamp = (v: View): View => {
    const { w: bw, h: bh } = size(), w = Math.min(Math.max(v.w, 400), Math.max(W, H * bw / bh)), h = w * bh / bw;
    const hold = (p: number, len: number, full: number) => (len >= full ? (full - len) / 2 : Math.min(Math.max(p, 0), full - len));
    return { w, x: hold(v.x, w, W), y: hold(v.y, h, H) };
  };
  const centre = (h: HexId, w = view.w) => { const [cx, cy] = hexCenter(h), { w: bw, h: bh } = size(); setView(clamp({ w, x: cx - w / 2, y: cy - w * bh / bw / 2 })); };
  // Works from the latest view, because several wheel events can arrive before the next drawing.
  const zoom = (by: number, at?: { x: number; y: number }) => setView(view => {
    const { w: bw, h: bh } = size(), p = at ?? { x: bw / 2, y: bh / 2 }, w = clamp({ ...view, w: view.w * by }).w, k = 1 / bw;
    return clamp({ w, x: view.x + p.x * k * (view.w - w), y: view.y + p.y * k * (view.w - w) });
  });
  // Back to the Prince when he moves, and when it is time to choose where to go.
  useEffect(() => { if (arrived) centre(state.hex); }, [state.hex, prompt.kind === 'hex']);
  useEffect(() => { arrived ? centre(state.hex, NEAR) : setView(clamp({ x: 0, y: 0, w: W })); }, [arrived]);
  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoom(wheelZoom(e), { x: e.clientX - r.left, y: e.clientY - r.top }); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  const { w: bw, h: bh } = box.current ? size() : { w: 780, h: 700 };
  const shown = hover ?? target.value, info = shown && legal.find(l => l.id === shown);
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
                'data-legal': s.id, tabIndex: 0, role: 'button', 'aria-label': `Travel to ${hexTitle(s.id)}`,
                onFocus: () => { target.value = s.id; }, onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(promptNo, s.id); } },
                onMouseDown: (e: MouseEvent) => e.preventDefault(), onClick: (e: MouseEvent) => { if (!drag.current?.moved) pick(s.id, e); },
              } : {})}><title>{hexTitle(s.id)}</title></polygon>
          );
        })}
        {arrived && <g class="token" data-testid="token" data-hex={state.hex} transform={`translate(${tx} ${ty + 14})`} aria-label={`You are in ${hexTitle(state.hex)}`}>
          <path d="M-30 -30 H30 V6 C30 28 12 40 0 48 C-12 40 -30 28 -30 6 Z" />
          <path class="sword" d="M0 -22 V30 M-13 -8 H13" />
        </g>}
      </svg>
      <div class="map-info" data-testid="hex-info">
        {shown ? <>{hexTitle(shown)}{info && <strong> {info.lost === null ? 'Road: you cannot get lost' : `Lost ${info.lost}+`}, Event {info.event}+</strong>}</> : arrived ? `You are in ${hexTitle(state.hex)}` : 'The caravan has not stopped yet'}
      </div>
      <div class="map-tools">
        <button onClick={() => zoom(1 / 1.3)} aria-label="Zoom in">+</button>
        <button onClick={() => zoom(1.3)} aria-label="Zoom out">−</button>
        <button disabled={!arrived} onClick={() => centre(state.hex, NEAR)}>Find me</button>
      </div>
    </section>
  );
}
