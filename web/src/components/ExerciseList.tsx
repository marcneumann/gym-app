import { useMemo, useState, type ReactNode } from 'react';
import { EQUIPMENT, MUSCLES, MUSCLE_LABEL } from '../muscles';
import { useExercises } from '../store';
import type { Exercise, MuscleId } from '../types';
import ExerciseForm from './ExerciseForm';
import ExerciseThumb from './ExerciseThumb';

/** Durchsuchbare, filterbare Übungsliste (Katalog und Auswahl-Dialog). */
export default function ExerciseList({ onPick, selectable, selected = [], renderExtra }: {
  onPick: (e: Exercise) => void;
  selectable?: boolean;
  selected?: number[];
  renderExtra?: (e: Exercise) => ReactNode;
}) {
  const { exercises, toggleFavorite, reload } = useExercises();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<MuscleId | ''>('');
  const [equip, setEquip] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [creating, setCreating] = useState(false);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return exercises
      .filter((e) => !t || e.name.toLowerCase().includes(t))
      .filter((e) => !muscle || e.primary_muscles.includes(muscle) || e.secondary_muscles.includes(muscle))
      .filter((e) => !equip || e.equipment === equip)
      .filter((e) => !onlyFav || e.is_favorite)
      .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.name.localeCompare(b.name, 'de'));
  }, [exercises, q, muscle, equip, onlyFav]);

  return (
    <div>
      <input className="search" placeholder="Übung suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="filters">
        <select value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleId | '')}>
          <option value="">Alle Muskeln</option>
          {MUSCLES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <select value={equip} onChange={(e) => setEquip(e.target.value)}>
          <option value="">Alles Equipment</option>
          {EQUIPMENT.map((x) => <option key={x}>{x}</option>)}
        </select>
        <button className={`chip ${onlyFav ? 'on' : ''}`} onClick={() => setOnlyFav(!onlyFav)}>★ Favoriten</button>
      </div>
      <button className="btn ghost full" onClick={() => setCreating(true)}>＋ Eigene Übung hinzufügen</button>
      <ul className="list">
        {list.map((e) => (
          <li key={e.id} className={selected.includes(e.id) ? 'selected' : ''}>
            <button className="item-main" onClick={() => onPick(e)}>
              <ExerciseThumb name={e.name} />
              <span className="txt">
                <strong>{e.name}</strong>
                <small>
                  {e.equipment} · {e.primary_muscles.map((m) => MUSCLE_LABEL[m]).join(', ')}
                  {e.is_custom && ' · eigene'}
                </small>
              </span>
            </button>
            {renderExtra?.(e)}
            <button
              className={`star ${e.is_favorite ? 'on' : ''}`}
              aria-label={e.is_favorite ? 'Favorit entfernen' : 'Als Favorit markieren'}
              onClick={() => toggleFavorite(e.id)}
            >{e.is_favorite ? '★' : '☆'}</button>
            {selectable && <span className="check">{selected.includes(e.id) ? '✓' : ''}</span>}
          </li>
        ))}
        {list.length === 0 && (
          <li className="empty">
            Keine Übung gefunden.
            <button className="btn primary" onClick={() => setCreating(true)}>„{q || 'Neue Übung'}“ anlegen</button>
          </li>
        )}
      </ul>
      {creating && (
        <ExerciseForm
          initialName={q}
          onCancel={() => setCreating(false)}
          onSaved={async (ex) => { await reload(); setCreating(false); onPick(ex); }}
        />
      )}
    </div>
  );
}
