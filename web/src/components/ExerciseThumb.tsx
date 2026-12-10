import { useState } from 'react';
import { exerciseImage } from '../exerciseImages';

export default function ExerciseThumb({ name, size = 'md', frame = 0 }: { name: string; size?: 'sm' | 'md'; frame?: 0 | 1 }) {
  const src = exerciseImage(name, frame);
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className={`thumb ph ${size}`} aria-hidden>🏋️</span>;
  return <img className={`thumb ${size}`} src={src} alt={name} loading="lazy" onError={() => setFailed(true)} />;
}
