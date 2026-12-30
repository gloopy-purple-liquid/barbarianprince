import { useMemo } from 'preact/hooks';

/** Dice from the sheet in public/minis: a row for each face, and in each row one whole turn that ends with that face up. A face of 0 is blank: not thrown yet.
 *  While tumbling they show passing faces, which mean nothing: the real roll comes when they land. */
export function Dice({ faces, tumbling = false }: { faces: number[]; tumbling?: boolean }) {
  const passing = useMemo(() => faces.map(() => 1 + Math.floor(Math.random() * 6)), [tumbling]);
  return (
    <div class={`dice big${tumbling ? ' tumbling' : faces[0] ? ' landed' : ''}`} role="img" aria-label={tumbling ? 'The dice are rolling' : !faces[0] ? 'Not rolled yet' : `Dice: ${faces.join(' and ')}`}>
      {faces.map((f, i) => <span class="d6" data-face={f} style={{ backgroundPositionY: `${(tumbling ? passing[i] : f) / 6 * 100}%` }} />)}
    </div>
  );
}
