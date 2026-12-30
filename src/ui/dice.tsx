import { useEffect, useState } from 'preact/hooks';

const SPOTS: Record<number, [number, number][]> = {
  0: [],
  1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
};

/** Drawn dice. A face of 0 is blank: not thrown yet. While tumbling they show passing faces, which mean nothing: the real roll comes when they land. */
export function Dice({ faces, tumbling = false }: { faces: number[]; tumbling?: boolean }) {
  const [shown, setShown] = useState(faces);
  useEffect(() => {
    if (!tumbling) return setShown(faces);
    const spin = () => setShown(old => old.map(f => (f + Math.floor(Math.random() * 5)) % 6 + 1)), t = setInterval(spin, 80);
    spin();
    return () => clearInterval(t);
  }, [tumbling, faces.join()]);
  const now = tumbling ? shown : faces;
  return (
    <div class={`dice big${tumbling ? ' tumbling' : ''}`} role="img" aria-label={tumbling ? 'The dice are rolling' : !faces[0] ? 'Not rolled yet' : `Dice: ${faces.join(' and ')}`}>
      {now.map(f => (
        <svg viewBox="0 0 48 48" data-face={f}>
          <rect x="2" y="2" width="44" height="44" rx="8" />
          {SPOTS[f].map(([x, y]) => <circle cx={12 + x * 12} cy={12 + y * 12} r="4.2" />)}
        </svg>
      ))}
    </div>
  );
}
