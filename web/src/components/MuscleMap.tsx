import { BACK, FRONT, MUSCLE_LABEL, type Shape } from '../muscles';
import type { MuscleId } from '../types';

interface Props {
  primary?: MuscleId[];
  secondary?: MuscleId[];
  /** Heatmap: Muskel -> Wert (z.B. Sätze). Überschreibt primary/secondary. */
  intensity?: Partial<Record<MuscleId, number>>;
  max?: number;
  size?: 'sm' | 'md';
}

const BODY = 'M72 62 Q100 54 128 62 Q142 66 142 92 L140 190 Q138 214 130 226 L70 226 Q62 214 60 190 L58 92 Q58 66 72 62 Z';

function Body({ shapes, fill }: { shapes: Shape[]; fill: (m: MuscleId) => { color: string; opacity: number } | null }) {
  return (
    <svg viewBox="0 0 200 420" className="musclemap-svg" role="img">
      <g className="silhouette">
        <circle cx="100" cy="32" r="17" />
        <rect x="92" y="46" width="16" height="16" rx="4" />
        <path d={BODY} />
        <rect x="38" y="78" width="21" height="136" rx="10" transform="rotate(3 48 78)" />
        <rect x="141" y="78" width="21" height="136" rx="10" transform="rotate(-3 152 78)" />
        <rect x="68" y="222" width="31" height="184" rx="14" />
        <rect x="101" y="222" width="31" height="184" rx="14" />
      </g>
      {shapes.map((s, i) => {
        const f = fill(s.m);
        const style = f ? { fill: f.color, opacity: f.opacity } : undefined;
        const cls = f ? 'muscle active' : 'muscle';
        return s.t === 'e' ? (
          <ellipse key={i} className={cls} style={style} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry}
            transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined}>
            <title>{MUSCLE_LABEL[s.m]}</title>
          </ellipse>
        ) : (
          <path key={i} className={cls} style={style} d={s.d}>
            <title>{MUSCLE_LABEL[s.m]}</title>
          </path>
        );
      })}
    </svg>
  );
}

export default function MuscleMap({ primary = [], secondary = [], intensity, max, size = 'md' }: Props) {
  const peak = max ?? Math.max(1, ...Object.values(intensity ?? {}).map((v) => v ?? 0));
  const fill = (m: MuscleId) => {
    if (intensity) {
      const v = intensity[m] ?? 0;
      if (v <= 0) return null;
      return { color: 'var(--accent)', opacity: 0.25 + 0.75 * Math.min(1, v / peak) };
    }
    if (primary.includes(m)) return { color: 'var(--primary-muscle)', opacity: 0.95 };
    if (secondary.includes(m)) return { color: 'var(--secondary-muscle)', opacity: 0.7 };
    return null;
  };
  return (
    <div className={`musclemap ${size}`}>
      <figure>
        <Body shapes={FRONT} fill={fill} />
        <figcaption>Vorne</figcaption>
      </figure>
      <figure>
        <Body shapes={BACK} fill={fill} />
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
