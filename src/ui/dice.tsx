import { useMemo } from 'preact/hooks';

/** Dice from the sheet in public/minis: a row for each face, and in each row one whole turn that ends with that face up.
 *  Without faces they lie there waiting, some side up, as dice do. That side means nothing, nor do those that pass while they tumble. */
export function Dice({ count, faces, tumbling = false }: { count: number; faces?: number[]; tumbling?: boolean }) {
  const any = useMemo(() => Array.from({ length: count }, () => 1 + Math.floor(Math.random() * 6)), [count, tumbling]);
  return (
    <div class={`dice big${tumbling ? ' tumbling' : faces ? ' landed' : ' waiting'}`} role="img" aria-label={tumbling ? 'The dice are rolling' : faces ? `Dice: ${faces.join(' and ')}` : 'Not rolled yet'}>
      {(faces ?? any).map(f => <span class="d6" data-face={f} style={{ backgroundPositionY: `${(f - 1) / 5 * 100}%` }} />)}
    </div>
  );
}
