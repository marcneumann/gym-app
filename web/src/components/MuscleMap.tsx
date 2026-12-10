import { anteriorData, posteriorData } from '../anatomy/bodyData';
import type { LibMuscle } from '../anatomy/bodyData';
import { MUSCLE_LABEL } from '../muscles';
import type { MuscleId } from '../types';

interface Props {
  primary?: MuscleId[];
  secondary?: MuscleId[];
  /** Heatmap: Muskel -> Wert (z.B. Sätze). Überschreibt primary/secondary. */
  intensity?: Partial<Record<MuscleId, number>>;
  max?: number;
  size?: 'sm' | 'md';
}

/** Unsere Muskelgruppen -> Regionen des Körpermodells. */
const REGIONS: Record<MuscleId, LibMuscle[]> = {
  chest: ['chest'],
  front_delts: ['front-deltoids'],
  side_delts: ['front-deltoids', 'back-deltoids'],
  rear_delts: ['back-deltoids'],
  traps: ['trapezius', 'neck'],
  lats: ['upper-back'],
  lower_back: ['lower-back'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearm'],
  abs: ['abs'],
  obliques: ['obliques'],
  glutes: ['gluteal'],
  quads: ['quadriceps'],
  hamstrings: ['hamstring'],
  adductors: ['adductor', 'abductors'],
  calves: ['calves', 'left-soleus', 'right-soleus'],
};

const LABEL_OF: Partial<Record<LibMuscle, MuscleId>> = {
  chest: 'chest', 'front-deltoids': 'front_delts', 'back-deltoids': 'rear_delts', trapezius: 'traps', neck: 'traps',
  'upper-back': 'lats', 'lower-back': 'lower_back', biceps: 'biceps', triceps: 'triceps', forearm: 'forearms', abs: 'abs',
  obliques: 'obliques', gluteal: 'glutes', quadriceps: 'quads', hamstring: 'hamstrings', adductor: 'adductors',
  abductors: 'adductors', calves: 'calves', 'left-soleus': 'calves', 'right-soleus': 'calves',
};

interface Paint { color: string; opacity: number }

function Body({ data, paint }: { data: typeof anteriorData; paint: Map<LibMuscle, Paint> }) {
  return (
    <svg viewBox="0 0 100 200" className="musclemap-svg" role="img">
      {data.map((m) =>
        m.svgPoints.map((pts, i) => {
          const p = paint.get(m.muscle);
          const lbl = LABEL_OF[m.muscle];
          return (
            <polygon key={`${m.muscle}-${i}`} points={pts} className={p ? 'muscle active' : 'muscle'}
              style={p ? { fill: p.color, opacity: p.opacity } : undefined}>
              {lbl && <title>{MUSCLE_LABEL[lbl]}</title>}
            </polygon>
          );
        })
      )}
    </svg>
  );
}

export default function MuscleMap({ primary = [], secondary = [], intensity, max, size = 'md' }: Props) {
  const peak = max ?? Math.max(1, ...Object.values(intensity ?? {}).map((v) => v ?? 0));
  // Pro Region den stärksten Wert behalten
  const paint = new Map<LibMuscle, Paint & { rank: number }>();
  const put = (id: MuscleId, color: string, opacity: number, rank: number) => {
    for (const r of REGIONS[id]) {
      const cur = paint.get(r);
      if (!cur || rank > cur.rank) paint.set(r, { color, opacity, rank });
    }
  };
  if (intensity) {
    (Object.keys(intensity) as MuscleId[]).forEach((id) => {
      const v = intensity[id] ?? 0;
      if (v > 0) put(id, 'var(--accent)', 0.3 + 0.7 * Math.min(1, v / peak), v);
    });
  } else {
    secondary.forEach((id) => put(id, 'var(--secondary-muscle)', 0.85, 1));
    primary.forEach((id) => put(id, 'var(--primary-muscle)', 1, 2));
  }
  return (
    <div className={`musclemap ${size}`}>
      <figure>
        <Body data={anteriorData} paint={paint} />
        <figcaption>Vorne</figcaption>
      </figure>
      <figure>
        <Body data={posteriorData} paint={paint} />
        <figcaption>Hinten</figcaption>
      </figure>
    </div>
  );
}

export function MuscleLegend() {
  return (
    <div className="legend">
      <span><i style={{ background: 'var(--primary-muscle)' }} /> Primär</span>
      <span><i style={{ background: 'var(--secondary-muscle)' }} /> Sekundär</span>
    </div>
  );
}
