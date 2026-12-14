import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import MuscleMap, { MuscleLegend } from '../components/MuscleMap';
import { fmtDate, fmtDuration, fmtNum, fmtTime, fmtVolume, hydrate, supersetLabels } from '../lib';
import { useExercises, useWorkout } from '../store';
import type { MuscleId, Workout, WorkoutSummary } from '../types';

export function History() {
  const [list, setList] = useState<WorkoutSummary[] | null>(null);
  useEffect(() => { api.workouts().then(setList).catch(() => setList([])); }, []);
  return (
    <div className="page">
      <h1>Verlauf</h1>
      {list === null && <p className="muted">Lade …</p>}
      {list?.length === 0 && <p className="muted">Noch keine abgeschlossenen Trainings.</p>}
      <ul className="list cards">
        {list?.map((w) => (
          <li key={w.id} className="card">
            <Link to={`/verlauf/${w.id}`} className="grow">
              <strong>{w.name}</strong>
              <small>{fmtDate(w.started_at)} · {fmtTime(w.started_at)} · {fmtDuration((+new Date(w.ended_at) - +new Date(w.started_at)) / 1000)}</small>
              <small>{w.sets} Sätze · {fmtVolume(w.volume)}</small>
              <small className="muted">{w.exercise_names.join(' · ')}</small>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WorkoutDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { byId } = useExercises();
  const { workout: active, start } = useWorkout();
  const [w, setW] = useState<Workout | null>(null);
  useEffect(() => { api.workout(Number(id)).then((x) => setW(hydrate(x))).catch(() => {}); }, [id]);
  const labels = useMemo(() => supersetLabels(w?.exercises ?? []), [w]);
  if (!w) return <div className="page"><p className="muted">Lade …</p></div>;

  const template = () => w.exercises.map((e) => ({
    exercise_id: e.exercise_id, superset_group: e.superset_group, rest_seconds: e.rest_seconds, note: e.note,
    sets: e.sets.map((s) => ({ weight: s.weight, reps: s.reps, type: s.type, done: false })),
  }));

  async function saveAsRoutine() {
    const name = prompt('Name der Vorlage:', w!.name);
    if (!name?.trim()) return;
    await api.createRoutine(name.trim(), template());
    alert('Vorlage gespeichert. Du findest sie auf dem Tab „Training“.');
  }

  async function repeat() {
    if (active) { alert('Es läuft bereits ein Training. Beende oder verwirf es zuerst.'); return; }
    await start(w!.name, template() as never);
    nav('/');
  }

  const prim = new Set<MuscleId>(); const sec = new Set<MuscleId>();
  w.exercises.forEach((e) => { byId.get(e.exercise_id)?.primary_muscles.forEach((m) => prim.add(m)); byId.get(e.exercise_id)?.secondary_muscles.forEach((m) => sec.add(m)); });
  const dur = w.ended_at ? (+new Date(w.ended_at) - +new Date(w.started_at)) / 1000 : 0;
  const vol = w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.type !== 'warmup').reduce((b, s) => b + (s.weight || 0) * (s.reps || 0), 0), 0);

  return (
    <div className="page">
      <button className="btn ghost sm" onClick={() => nav('/verlauf')}>← Verlauf</button>
      <h1>{w.name}</h1>
      <p className="muted">{fmtDate(w.started_at)} · {fmtTime(w.started_at)} · {fmtDuration(dur)} · {fmtVolume(vol)}</p>
      <div className="row">
        <button className="btn primary grow" onClick={repeat}>Training wiederholen</button>
        <button className="btn ghost grow" onClick={saveAsRoutine}>Als Vorlage speichern</button>
      </div>
      <div className="card">
        <MuscleMap primary={[...prim]} secondary={[...sec].filter((m) => !prim.has(m))} size="sm" />
        <MuscleLegend />
      </div>
      {w.exercises.map((e) => (
        <section key={e.uid} className="card">
          <Link to={`/uebungen/${e.exercise_id}`}>
            {labels.get(e.uid) && <span className="badge">{labels.get(e.uid)}</span>} <strong>{byId.get(e.exercise_id)?.name}</strong>
          </Link>
          {e.note && <small className="muted">{e.note}</small>}
          <ol className="set-summary">
            {e.sets.map((s) => <li key={s.uid}>{s.type === 'warmup' ? 'Aufwärmen: ' : ''}{fmtNum(s.weight) || '–'} kg × {s.reps ?? '–'}</li>)}
          </ol>
        </section>
      ))}
      <button className="btn ghost danger full" onClick={async () => { if (confirm('Training löschen?')) { await api.deleteWorkout(w.id); nav('/verlauf'); } }}>Training löschen</button>
    </div>
  );
}
