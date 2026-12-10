import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import ExerciseList from '../components/ExerciseList';
import MuscleMap, { MuscleLegend } from '../components/MuscleMap';
import { fmtDuration, fmtNum, newExercise, parseNum, supersetLabels, uid } from '../lib';
import { useExercises, useTimer, useWorkout } from '../store';
import type { Exercise, MuscleId, Routine, WExercise, WSet } from '../types';

type Last = Record<number, { weight: number | null; reps: number | null }[]>;

function NumInput({ value, onChange, placeholder, mode }: {
  value: number | null; onChange: (v: number | null) => void; placeholder?: string; mode: 'decimal' | 'numeric';
}) {
  const [text, setText] = useState(fmtNum(value));
  useEffect(() => {
    if (parseNum(text) !== value) setText(fmtNum(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      className="num"
      inputMode={mode}
      value={text}
      placeholder={placeholder}
      onChange={(e) => { setText(e.target.value); onChange(parseNum(e.target.value)); }}
      onFocus={(e) => e.target.select()}
    />
  );
}

/* ---------------- Startseite ohne laufendes Training ---------------- */
function Start() {
  const { start } = useWorkout();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const { byId } = useExercises();
  useEffect(() => { api.routines().then(setRoutines).catch(() => {}); }, []);

  return (
    <div className="page">
      <h1>Training</h1>
      <button className="btn primary big full" onClick={() => start('Training')}>＋ Leeres Training starten</button>
      <h2>Vorlagen</h2>
      {routines.length === 0 && (
        <p className="muted">Noch keine Vorlagen. Während eines Trainings kannst du es über „Als Vorlage“ ablegen.</p>
      )}
      <ul className="list cards">
        {routines.map((r) => {
          const prim = [...new Set(r.exercises.flatMap((e) => byId.get(e.exercise_id)?.primary_muscles ?? []))] as MuscleId[];
          return (
            <li key={r.id} className="card">
              <div className="grow">
                <strong>{r.name}</strong>
                <small>{r.exercises.map((e) => byId.get(e.exercise_id)?.name).filter(Boolean).join(' · ')}</small>
              </div>
              <MuscleMap primary={prim} size="sm" />
              <div className="row">
                <button className="btn primary" onClick={() => start(r.name, r.exercises)}>Starten</button>
                <button className="btn ghost" onClick={async () => {
                  if (confirm(`Vorlage „${r.name}“ löschen?`)) { await api.deleteRoutine(r.id); setRoutines((x) => x.filter((y) => y.id !== r.id)); }
                }}>Löschen</button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------------- Laufendes Training ---------------- */
function Active() {
  const { workout, update, finish, discard, saving } = useWorkout();
  const { byId } = useExercises();
  const timer = useTimer();
  const nav = useNavigate();
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [showMap, setShowMap] = useState(false);
  const [last, setLast] = useState<Last>({});
  const [now, setNow] = useState(Date.now());

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);

  const ids = workout?.exercises.map((e) => e.exercise_id).join(',') ?? '';
  useEffect(() => {
    if (!workout) return;
    for (const e of workout.exercises) {
      if (last[e.exercise_id] === undefined) {
        setLast((l) => ({ ...l, [e.exercise_id]: [] }));
        api.lastSets(e.exercise_id)
          .then((r) => setLast((l) => ({ ...l, [e.exercise_id]: r.sets.filter((s) => s.type !== 'warmup') })))
          .catch(() => {});
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  const labels = useMemo(() => supersetLabels(workout?.exercises ?? []), [workout?.exercises]);
  const coverage = useMemo(() => {
    const p = new Set<MuscleId>(); const s = new Set<MuscleId>();
    for (const e of workout?.exercises ?? []) {
      const ex = byId.get(e.exercise_id);
      ex?.primary_muscles.forEach((m) => p.add(m));
      ex?.secondary_muscles.forEach((m) => s.add(m));
    }
    return { primary: [...p], secondary: [...s].filter((m) => !p.has(m)) };
  }, [workout?.exercises, byId]);

  if (!workout) return null;
  const elapsed = (now - new Date(workout.started_at).getTime()) / 1000;
  const doneSets = workout.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const volume = workout.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done && s.type !== 'warmup').reduce((b, s) => b + (s.weight || 0) * (s.reps || 0), 0), 0);

  const patchEx = (uidv: string, fn: (e: WExercise) => WExercise) =>
    update((w) => ({ ...w, exercises: w.exercises.map((e) => (e.uid === uidv ? fn(e) : e)) }));
  const patchSet = (euid: string, suid: string, fn: (s: WSet) => WSet) =>
    patchEx(euid, (e) => ({ ...e, sets: e.sets.map((s) => (s.uid === suid ? fn(s) : s)) }));

  function placeholderFor(e: WExercise, idx: number) {
    const l = last[e.exercise_id] ?? [];
    const normalIdx = e.sets.slice(0, idx).filter((s) => s.type !== 'warmup').length;
    const prevSet = [...e.sets.slice(0, idx)].reverse().find((s) => s.type !== 'warmup' && (s.weight !== null || s.reps !== null));
    return l[normalIdx] ?? l[l.length - 1] ?? (prevSet ? { weight: prevSet.weight, reps: prevSet.reps } : null);
  }

  function toggleDone(e: WExercise, s: WSet, idx: number) {
    const becomingDone = !s.done;
    const ph = placeholderFor(e, idx);
    patchSet(e.uid, s.uid, (x) => ({
      ...x,
      done: becomingDone,
      weight: becomingDone && x.weight === null ? ph?.weight ?? null : x.weight,
      reps: becomingDone && x.reps === null ? ph?.reps ?? null : x.reps,
    }));
    if (becomingDone) {
      // Supersatz: Pause erst nach der letzten Übung der Gruppe
      const i = workout!.exercises.findIndex((x) => x.uid === e.uid);
      const next = workout!.exercises[i + 1];
      const midSuperset = e.superset_group !== null && next?.superset_group === e.superset_group;
      if (!midSuperset && e.rest_seconds > 0) timer.start(e.rest_seconds);
    }
  }

  function addSet(e: WExercise) {
    const prev = [...e.sets].reverse().find((s) => s.type !== 'warmup');
    patchEx(e.uid, (x) => ({ ...x, sets: [...x.sets, { uid: uid(), weight: null, reps: null, type: 'normal', done: false }] }));
    void prev;
  }

  function normalize(exs: WExercise[]) {
    const counts = new Map<number, number>();
    exs.forEach((e) => e.superset_group !== null && counts.set(e.superset_group, (counts.get(e.superset_group) || 0) + 1));
    return exs.map((e) => (e.superset_group !== null && (counts.get(e.superset_group) || 0) < 2 ? { ...e, superset_group: null } : e));
  }

  function joinNext(i: number) {
    update((w) => {
      const exs = w.exercises.map((e) => ({ ...e }));
      const a = exs[i], b = exs[i + 1];
      const g = a.superset_group ?? Math.max(0, ...exs.map((e) => e.superset_group ?? 0)) + 1;
      const old = b.superset_group;
      a.superset_group = g;
      exs.forEach((e) => { if (e === b || (old !== null && e.superset_group === old)) e.superset_group = g; });
      return { ...w, exercises: normalize(exs) };
    });
  }

  function unlink(i: number) {
    update((w) => {
      const exs = w.exercises.map((e) => ({ ...e }));
      const g = exs[i].superset_group;
      if (g === null) return w;
      const newG = Math.max(0, ...exs.map((e) => e.superset_group ?? 0)) + 1;
      exs[i].superset_group = null;
      for (let j = i + 1; j < exs.length && exs[j].superset_group === g; j++) exs[j].superset_group = newG;
      return { ...w, exercises: normalize(exs) };
    });
  }

  function move(i: number, d: -1 | 1) {
    update((w) => {
      const exs = [...w.exercises];
      const j = i + d;
      if (j < 0 || j >= exs.length) return w;
      [exs[i], exs[j]] = [exs[j], exs[i]];
      // Supersatz-Gruppen müssen zusammenhängend bleiben -> sonst auflösen
      const seen = new Set<number>(); let prev: number | null = null;
      const broken = new Set<number>();
      for (const e of exs) {
        const g = e.superset_group;
        if (g !== null && g !== prev && seen.has(g)) broken.add(g);
        if (g !== null) seen.add(g);
        prev = g;
      }
      return { ...w, exercises: normalize(exs.map((e) => (e.superset_group !== null && broken.has(e.superset_group) ? { ...e, superset_group: null } : e))) };
    });
  }

  function addPicked() {
    const rest = 90;
    update((w) => ({ ...w, exercises: [...w.exercises, ...picked.map((id) => newExercise(id, rest))] }));
    setPicked([]); setPicking(false);
  }

  async function onFinish() {
    const open = workout!.exercises.reduce((a, e) => a + e.sets.filter((s) => !s.done).length, 0);
    if (doneSets === 0) {
      if (confirm('Kein Satz abgehakt. Training verwerfen?')) { await discard(); }
      return;
    }
    if (open > 0 && !confirm(`${open} nicht abgehakte Sätze werden verworfen. Training beenden?`)) return;
    const id = await finish();
    if (id) nav(`/verlauf/${id}`);
  }

  async function saveRoutine() {
    const name = prompt('Name der Vorlage:', workout!.name);
    if (!name) return;
    await api.createRoutine(name, workout!.exercises.map((e) => ({
      exercise_id: e.exercise_id, superset_group: e.superset_group, rest_seconds: e.rest_seconds, note: e.note,
      sets: e.sets.map((s) => ({ weight: s.weight, reps: s.reps, type: s.type, done: false })),
    })));
    alert('Vorlage gespeichert.');
  }

  return (
    <div className="page">
      <div className="workout-head">
        <input className="title-input" value={workout.name} onChange={(e) => update((w) => ({ ...w, name: e.target.value }))} />
        <div className="stats-row">
          <span>⏱ {fmtDuration(elapsed)}</span>
          <span>🏋 {Math.round(volume).toLocaleString('de-DE')} kg</span>
          <span>✓ {doneSets} Sätze</span>
          <span className="muted">{saving ? 'speichert …' : 'gespeichert'}</span>
        </div>
        <div className="row">
          <button className="btn primary grow" onClick={onFinish}>Beenden</button>
          <button className="btn ghost" onClick={saveRoutine}>Als Vorlage</button>
          <button className="btn ghost danger" onClick={async () => { if (confirm('Training wirklich verwerfen?')) await discard(); }}>Verwerfen</button>
        </div>
      </div>

      <details className="card coverage" open={showMap} onToggle={(e) => setShowMap((e.target as HTMLDetailsElement).open)}>
        <summary>Muskelabdeckung dieses Trainings</summary>
        {workout.exercises.length === 0
          ? <p className="muted">Füge Übungen hinzu, um zu sehen, welche Muskeln du trainierst.</p>
          : <><MuscleMap primary={coverage.primary} secondary={coverage.secondary} size="sm" /><MuscleLegend /></>}
      </details>

      {workout.exercises.map((e, i) => {
        const ex = byId.get(e.exercise_id);
        const label = labels.get(e.uid);
        const inGroup = e.superset_group !== null;
        const startsGroup = inGroup && workout.exercises[i - 1]?.superset_group !== e.superset_group;
        const endsGroup = inGroup && workout.exercises[i + 1]?.superset_group !== e.superset_group;
        const canJoin = i < workout.exercises.length - 1 && !(inGroup && workout.exercises[i + 1].superset_group === e.superset_group);
        return (
          <section key={e.uid} className={`ex-card ${inGroup ? 'superset' : ''} ${startsGroup ? 'sg-start' : ''} ${endsGroup ? 'sg-end' : ''}`}
            style={inGroup ? ({ '--sg': `var(--sg${(e.superset_group! - 1) % 4})` } as React.CSSProperties) : undefined}>
            <header>
              {label && <span className="badge">{label}</span>}
              <Link to={`/uebungen/${e.exercise_id}`} className="ex-title">{ex?.name ?? `Übung #${e.exercise_id}`}</Link>
              <details className="menu">
                <summary aria-label="Menü">⋯</summary>
                <div className="menu-pop" onClick={(ev) => (ev.currentTarget.parentElement as HTMLDetailsElement).removeAttribute('open')}>
                  {canJoin && <button onClick={() => joinNext(i)}>🔗 Supersatz mit nächster Übung</button>}
                  {inGroup && <button onClick={() => unlink(i)}>Aus Supersatz lösen</button>}
                  {i > 0 && <button onClick={() => move(i, -1)}>↑ Nach oben</button>}
                  {i < workout.exercises.length - 1 && <button onClick={() => move(i, 1)}>↓ Nach unten</button>}
                  <button className="danger" onClick={() => update((w) => ({ ...w, exercises: normalize(w.exercises.filter((x) => x.uid !== e.uid)) }))}>Übung entfernen</button>
                </div>
              </details>
            </header>
            <div className="ex-meta">
              <label>Pause
                <select value={e.rest_seconds} onChange={(ev) => patchEx(e.uid, (x) => ({ ...x, rest_seconds: Number(ev.target.value) }))}>
                  {[0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((s) => <option key={s} value={s}>{s === 0 ? 'Aus' : fmtDuration(s)}</option>)}
                </select>
              </label>
              {inGroup && <span className="muted">Supersatz – Pause nach der letzten Übung der Gruppe</span>}
            </div>
            <input className="note" placeholder="Notiz …" value={e.note} onChange={(ev) => patchEx(e.uid, (x) => ({ ...x, note: ev.target.value }))} />
            <table className="sets">
              <thead><tr><th>Satz</th><th>Zuletzt</th><th>kg</th><th>Wdh.</th><th /></tr></thead>
              <tbody>
                {e.sets.map((s, idx) => {
                  const ph = placeholderFor(e, idx);
                  const normalNo = e.sets.slice(0, idx + 1).filter((x) => x.type !== 'warmup').length;
                  return (
                    <tr key={s.uid} className={s.done ? 'done' : ''}>
                      <td>
                        <button className={`settype ${s.type}`} title="Satztyp wechseln (Aufwärmen / Arbeitssatz)"
                          onClick={() => patchSet(e.uid, s.uid, (x) => ({ ...x, type: x.type === 'warmup' ? 'normal' : 'warmup' }))}>
                          {s.type === 'warmup' ? 'W' : normalNo}
                        </button>
                      </td>
                      <td className="prev">{ph && (ph.weight !== null || ph.reps !== null) ? `${fmtNum(ph.weight) || '–'}×${ph.reps ?? '–'}` : '–'}</td>
                      <td><NumInput mode="decimal" value={s.weight} placeholder={fmtNum(ph?.weight)} onChange={(v) => patchSet(e.uid, s.uid, (x) => ({ ...x, weight: v }))} /></td>
                      <td><NumInput mode="numeric" value={s.reps} placeholder={ph?.reps != null ? String(ph.reps) : ''} onChange={(v) => patchSet(e.uid, s.uid, (x) => ({ ...x, reps: v === null ? null : Math.round(v) }))} /></td>
                      <td className="actions">
                        <button className={`tick ${s.done ? 'on' : ''}`} aria-label="Satz abhaken" onClick={() => toggleDone(e, s, idx)}>✓</button>
                        <button className="x" aria-label="Satz löschen" onClick={() => patchEx(e.uid, (x) => ({ ...x, sets: x.sets.filter((y) => y.uid !== s.uid) }))}>✕</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <button className="btn ghost full" onClick={() => addSet(e)}>＋ Satz hinzufügen</button>
          </section>
        );
      })}

      <button className="btn primary full big" onClick={() => setPicking(true)}>＋ Übung hinzufügen</button>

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
              <button className="btn primary full" disabled={picked.length === 0} onClick={addPicked}>
                {picked.length || ''} Übung{picked.length === 1 ? '' : 'en'} hinzufügen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Training() {
  const { workout, loaded } = useWorkout();
  if (!loaded) return <div className="page"><p className="muted">Lade …</p></div>;
  return workout ? <Active /> : <Start />;
}
