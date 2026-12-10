import { useState } from 'react';
import { api } from '../api';
import { EQUIPMENT, MUSCLES } from '../muscles';
import type { Exercise, MuscleId } from '../types';
import MuscleMap, { MuscleLegend } from './MuscleMap';

/** Dropdown-Mehrfachauswahl: Select zum Hinzufügen, Chips zum Entfernen. */
function MusclePicker({ label, value, onChange, exclude }: {
  label: string; value: MuscleId[]; onChange: (v: MuscleId[]) => void; exclude: MuscleId[];
}) {
  const options = MUSCLES.filter((m) => !value.includes(m.id) && !exclude.includes(m.id));
  const groups = [...new Set(options.map((o) => o.group))];
  return (
    <div className="field">
      <label>{label}</label>
      <select
        value=""
        onChange={(e) => { if (e.target.value) onChange([...value, e.target.value as MuscleId]); }}
      >
        <option value="">Muskelgruppe hinzufügen …</option>
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {options.filter((o) => o.group === g).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </optgroup>
        ))}
      </select>
      <div className="chips">
        {value.map((id) => (
          <button type="button" key={id} className="chip removable" onClick={() => onChange(value.filter((v) => v !== id))}>
            {MUSCLES.find((m) => m.id === id)?.label} ✕
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ExerciseForm({ initial, initialName = '', onSaved, onCancel }: {
  initial?: Exercise; initialName?: string; onSaved: (e: Exercise) => void; onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? initialName);
  const [equipment, setEquipment] = useState(initial?.equipment ?? 'Langhantel');
  const [primary, setPrimary] = useState<MuscleId[]>(initial?.primary_muscles ?? []);
  const [secondary, setSecondary] = useState<MuscleId[]>(initial?.secondary_muscles ?? []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    if (primary.length === 0) return setError('Bitte mindestens einen Primärmuskel wählen.');
    setBusy(true);
    try {
      const body = { name: name.trim(), equipment, primary_muscles: primary, secondary_muscles: secondary };
      const saved = initial ? await api.updateExercise(initial.id, body) : await api.createExercise(body);
      onSaved(saved);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>{initial ? 'Übung bearbeiten' : 'Neue Übung'}</h2>
        <div className="field">
          <label>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Kabel-Rudern einarmig" autoFocus />
        </div>
        <div className="field">
          <label>Equipment</label>
          <select value={equipment} onChange={(e) => setEquipment(e.target.value)}>
            {EQUIPMENT.map((x) => <option key={x}>{x}</option>)}
          </select>
        </div>
        <MusclePicker label="Primäre Muskelgruppen" value={primary} onChange={setPrimary} exclude={secondary} />
        <MusclePicker label="Sekundäre Muskelgruppen (optional)" value={secondary} onChange={setSecondary} exclude={primary} />
        <MuscleMap primary={primary} secondary={secondary} size="sm" />
        <MuscleLegend />
        {error && <p className="error">{error}</p>}
        <div className="row end">
          <button className="btn ghost" onClick={onCancel}>Abbrechen</button>
          <button className="btn primary" onClick={save} disabled={busy}>Speichern</button>
        </div>
      </div>
    </div>
  );
}
