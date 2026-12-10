import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import ExerciseList from '../components/ExerciseList';
import MuscleMap, { MuscleLegend } from '../components/MuscleMap';
import { fmtDuration, fmtNum, newExercise, parseNum, ssJoinNext, ssMove, ssNormalize, ssUnlink, supersetLabels, uid } from '../lib';
import { useExercises } from '../store';
import type { Exercise, MuscleId, WExercise } from '../types';

export default function RoutineEdit() {
  const { id } = useParams();
  const isNew = id === 'neu';
  const nav = useNavigate();
  const { byId } = useExercises();
  const [name, setName] = useState('');
  const [exs, setExs] = useState<WExercise[]>([]);
  const [ready, setReady] = useState(isNew);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isNew) return;
    api.routines().then((rs) => {
      const r = rs.find((x) => x.id === Number(id));
      if (r) {
        setName(r.name);
        setExs(r.exercises.map((e) => ({ ...e, uid: uid(), note: e.note ?? '', sets: e.sets.map((s) => ({ ...s, uid: uid(), done: false })) })));
      } else setError('Vorlage nicht gefunden.');
      setReady(true);
    }).catch(() => { setError('Laden fehlgeschlagen.'); setReady(true); });
  }, [id, isNew]);

  const patch = (u: string, fn: (e: WExercise) => WExercise) => setExs((l) => l.map((e) => (e.uid === u ? fn(e) : e)));
  const labels = supersetLabels(exs);
  const prim = new Set<MuscleId>(); const sec = new Set<MuscleId>();
  exs.forEach((e) => { byId.get(e.exercise_id)?.primary_muscles.forEach((m) => prim.add(m)); byId.get(e.exercise_id)?.secondary_muscles.forEach((m) => sec.add(m)); });

  async function save() {
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    if (exs.length === 0) return setError('Bitte mindestens eine Übung hinzufügen.');
    setBusy(true);
    const payload = exs.map((e) => ({
      exercise_id: e.exercise_id, superset_group: e.superset_group, rest_seconds: e.rest_seconds, note: e.note,
      sets: e.sets.map((s) => ({ weight: s.weight, reps: s.reps, type: s.type, done: false })),
    }));
    try {
      if (isNew) await api.createRoutine(name.trim(), payload); else await api.updateRoutine(Number(id), name.trim(), payload);
      nav('/');
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }

  if (!ready) return <div className="page"><p className="muted">Lade …</p></div>;

  return (
    <div className="page">
      <div className="row between">
        <Link className="btn ghost sm" to="/">← Abbrechen</Link>
        <button className="btn primary" onClick={save} disabled={busy}>Speichern</button>
      </div>
      <input className="title-input" placeholder="Name der Vorlage" value={name} onChange={(e) => setName(e.target.value)} />
      {error && <p className="error">{error}</p>}

      <details className="card coverage">
        <summary>Muskelabdeckung dieser Vorlage</summary>
        {exs.length === 0 ? <p className="muted">Noch keine Übungen.</p>
          : <><MuscleMap primary={[...prim]} secondary={[...sec].filter((m) => !prim.has(m))} size="sm" /><MuscleLegend /></>}
      </details>

      {exs.map((e, i) => {
        const inGroup = e.superset_group !== null;
        const startsGroup = inGroup && exs[i - 1]?.superset_group !== e.superset_group;
        const endsGroup = inGroup && exs[i + 1]?.superset_group !== e.superset_group;
        const canJoin = i < exs.length - 1 && !(inGroup && exs[i + 1].superset_group === e.superset_group);
        return (
          <section key={e.uid} className={`ex-card ${inGroup ? 'superset' : ''} ${startsGroup ? 'sg-start' : ''} ${endsGroup ? 'sg-end' : ''}`}
            style={inGroup ? ({ '--sg': `var(--sg${(e.superset_group! - 1) % 4})` } as React.CSSProperties) : undefined}>
            <header>
              {labels.get(e.uid) && <span className="badge">{labels.get(e.uid)}</span>}
              <span className="ex-title">{byId.get(e.exercise_id)?.name ?? `Übung #${e.exercise_id}`}</span>
              <details className="menu">
                <summary aria-label="Menü">⋯</summary>
                <div className="menu-pop" onClick={(ev) => (ev.currentTarget.parentElement as HTMLDetailsElement).removeAttribute('open')}>
                  {canJoin && <button onClick={() => setExs((l) => ssJoinNext(l, i))}>🔗 Supersatz mit nächster Übung</button>}
                  {inGroup && <button onClick={() => setExs((l) => ssUnlink(l, i))}>Aus Supersatz lösen</button>}
                  {i > 0 && <button onClick={() => setExs((l) => ssMove(l, i, -1))}>↑ Nach oben</button>}
                  {i < exs.length - 1 && <button onClick={() => setExs((l) => ssMove(l, i, 1))}>↓ Nach unten</button>}
                  <button className="danger" onClick={() => setExs((l) => ssNormalize(l.filter((x) => x.uid !== e.uid)))}>Übung entfernen</button>
                </div>
              </details>
            </header>
            <div className="ex-meta">
              <label>Pause
                <select value={e.rest_seconds} onChange={(ev) => patch(e.uid, (x) => ({ ...x, rest_seconds: Number(ev.target.value) }))}>
                  {[0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((s) => <option key={s} value={s}>{s === 0 ? 'Aus' : fmtDuration(s)}</option>)}
                </select>
              </label>
            </div>
            <table className="sets">
              <thead><tr><th>Satz</th><th>kg</th><th>Wdh.</th><th /></tr></thead>
              <tbody>
                {e.sets.map((s, idx) => (
                  <tr key={s.uid}>
                    <td>
                      <button className={`settype ${s.type}`} title="Satztyp wechseln"
                        onClick={() => patch(e.uid, (x) => ({ ...x, sets: x.sets.map((y) => (y.uid === s.uid ? { ...y, type: y.type === 'warmup' ? 'normal' : 'warmup' } : y)) }))}>
                        {s.type === 'warmup' ? 'W' : e.sets.slice(0, idx + 1).filter((y) => y.type !== 'warmup').length}
                      </button>
                    </td>
                    <td><input className="num" inputMode="decimal" defaultValue={fmtNum(s.weight)} placeholder="kg"
                      onChange={(ev) => patch(e.uid, (x) => ({ ...x, sets: x.sets.map((y) => (y.uid === s.uid ? { ...y, weight: parseNum(ev.target.value) } : y)) }))} /></td>
                    <td><input className="num" inputMode="numeric" defaultValue={s.reps ?? ''} placeholder="Wdh."
                      onChange={(ev) => { const v = parseNum(ev.target.value); patch(e.uid, (x) => ({ ...x, sets: x.sets.map((y) => (y.uid === s.uid ? { ...y, reps: v === null ? null : Math.round(v) } : y)) })); }} /></td>
                    <td className="actions"><button className="x" aria-label="Satz löschen" onClick={() => patch(e.uid, (x) => ({ ...x, sets: x.sets.filter((y) => y.uid !== s.uid) }))}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="btn ghost full" onClick={() => patch(e.uid, (x) => {
              const last = x.sets[x.sets.length - 1];
              return { ...x, sets: [...x.sets, { uid: uid(), weight: last?.weight ?? null, reps: last?.reps ?? null, type: 'normal', done: false }] };
            })}>＋ Satz hinzufügen</button>
          </section>
        );
      })}

      <button className="btn primary full big" onClick={() => setPicking(true)}>＋ Übung hinzufügen</button>
      {!isNew && (
        <button className="btn ghost danger full" onClick={async () => {
          if (confirm(`Vorlage „${name}“ löschen?`)) { await api.deleteRoutine(Number(id)); nav('/'); }
        }}>Vorlage löschen</button>
      )}

      {picking && (
        <div className="modal-backdrop">
          <div className="modal tall">
            <div className="row between">
              <h2>Übungen wählen</h2>
              <button className="btn ghost sm" onClick={() => { setPicking(false); setPicked([]); }}>Schließen</button>
            </div>
            <ExerciseList selectable selected={picked}
              onPick={(ex: Exercise) => setPicked((p) => (p.includes(ex.id) ? p.filter((x) => x !== ex.id) : [...p, ex.id]))} />
            <div className="sticky-bottom">
              <button className="btn primary full" disabled={picked.length === 0}
                onClick={() => { setExs((l) => [...l, ...picked.map((pid) => newExercise(pid))]); setPicked([]); setPicking(false); }}>
                {picked.length || ''} Übung{picked.length === 1 ? '' : 'en'} hinzufügen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
