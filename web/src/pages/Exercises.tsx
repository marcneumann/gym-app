import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts';
import { api } from '../api';
import ExerciseForm from '../components/ExerciseForm';
import ExerciseList from '../components/ExerciseList';
import ExerciseThumb from '../components/ExerciseThumb';
import { exerciseImage } from '../exerciseImages';
import MuscleMap, { MuscleLegend } from '../components/MuscleMap';
import { fmtDate, fmtNum, fmtShort } from '../lib';
import { MUSCLE_LABEL } from '../muscles';
import { useExercises } from '../store';
import type { ExerciseStats } from '../types';

export function Exercises() {
  const nav = useNavigate();
  return (
    <div className="page">
      <h1>Übungen</h1>
      <ExerciseList onPick={(e) => nav(`/uebungen/${e.id}`)} />
    </div>
  );
}

type Metric = 'est1RM' | 'maxWeight' | 'volume' | 'maxReps';
const METRICS: { id: Metric; label: string; unit: string }[] = [
  { id: 'est1RM', label: 'Geschätztes 1RM', unit: 'kg' },
  { id: 'maxWeight', label: 'Max. Gewicht', unit: 'kg' },
  { id: 'volume', label: 'Volumen', unit: 'kg' },
  { id: 'maxReps', label: 'Max. Wdh.', unit: '' },
];

export function ExerciseDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { byId, toggleFavorite, reload } = useExercises();
  const ex = byId.get(Number(id));
  const [stats, setStats] = useState<ExerciseStats | null>(null);
  const [metric, setMetric] = useState<Metric>('est1RM');
  const [editing, setEditing] = useState(false);

  useEffect(() => { api.exerciseStats(Number(id)).then(setStats).catch(() => {}); }, [id]);

  if (!ex) return <div className="page"><p className="muted">Übung nicht gefunden.</p></div>;

  const m = METRICS.find((x) => x.id === metric)!;
  const data = (stats?.points ?? []).map((p) => ({ ...p, label: fmtShort(p.date) }));
  const grouped = new Map<number, { name: string; date: string; sets: string[] }>();
  for (const h of stats?.history ?? []) {
    if (!grouped.has(h.workout_id)) grouped.set(h.workout_id, { name: h.workout_name, date: h.date, sets: [] });
    grouped.get(h.workout_id)!.sets.push(`${h.type === 'warmup' ? 'W ' : ''}${fmtNum(h.weight) || '–'} kg × ${h.reps ?? '–'}`);
  }

  return (
    <div className="page">
      <div className="row between">
        <button className="btn ghost sm" onClick={() => nav(-1)}>← Zurück</button>
        <button className={`star big ${ex.is_favorite ? 'on' : ''}`} onClick={() => toggleFavorite(ex.id)}>{ex.is_favorite ? '★' : '☆'}</button>
      </div>
      <h1>{ex.name}</h1>
      <p className="muted">{ex.equipment}{ex.is_custom && ' · eigene Übung'}</p>

      {exerciseImage(ex.name) && (
        <div className="ex-photos">
          <ExerciseThumb name={ex.name} frame={0} size="md" />
          <ExerciseThumb name={ex.name} frame={1} size="md" />
        </div>
      )}
      <div className="card">
        <MuscleMap primary={ex.primary_muscles} secondary={ex.secondary_muscles} />
        <MuscleLegend />
        <p><strong>Primär:</strong> {ex.primary_muscles.map((x) => MUSCLE_LABEL[x]).join(', ')}</p>
        {ex.secondary_muscles.length > 0 && <p><strong>Sekundär:</strong> {ex.secondary_muscles.map((x) => MUSCLE_LABEL[x]).join(', ')}</p>}
        {ex.is_custom && (
          <div className="row">
            <button className="btn ghost" onClick={() => setEditing(true)}>Bearbeiten</button>
            <button className="btn ghost danger" onClick={async () => {
              if (!confirm('Übung löschen?')) return;
              await api.deleteExercise(ex.id); await reload(); nav('/uebungen');
            }}>Löschen</button>
          </div>
        )}
      </div>

      <h2>Entwicklung</h2>
      {data.length === 0 ? (
        <p className="muted">Noch keine abgeschlossenen Trainings mit dieser Übung. Sobald du sie trainierst, siehst du hier deinen Verlauf.</p>
      ) : (
        <div className="card">
          <div className="chips">
            {METRICS.map((x) => <button key={x.id} className={`chip ${metric === x.id ? 'on' : ''}`} onClick={() => setMetric(x.id)}>{x.label}</button>)}
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height={220}>
              {metric === 'volume' ? (
                <BarChart data={data}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--muted)" fontSize={12} />
                  <YAxis stroke="var(--muted)" fontSize={12} width={44} />
                  <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)' }} formatter={(v) => [`${v} ${m.unit}`, m.label]} />
                  <Bar dataKey="volume" fill="var(--accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <LineChart data={data}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--muted)" fontSize={12} />
                  <YAxis stroke="var(--muted)" fontSize={12} width={44} domain={['auto', 'auto']} />
                  <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)' }} formatter={(v) => [`${v} ${m.unit}`.trim(), m.label]} />
                  <Line type="monotone" dataKey={metric} stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {stats && stats.points.length > 0 && (
        <>
          <h2>Bestleistungen</h2>
          <div className="pr-grid">
            {stats.prs.maxWeight && <div className="card pr"><small>Max. Gewicht</small><strong>{fmtNum(stats.prs.maxWeight.value)} kg</strong><small>{fmtDate(stats.prs.maxWeight.date)}</small></div>}
            {stats.prs.est1RM && <div className="card pr"><small>Geschätztes 1RM</small><strong>{fmtNum(stats.prs.est1RM.value)} kg</strong><small>{fmtDate(stats.prs.est1RM.date)}</small></div>}
            {stats.prs.volume && <div className="card pr"><small>Bestes Volumen</small><strong>{Math.round(stats.prs.volume.value).toLocaleString('de-DE')} kg</strong><small>{fmtDate(stats.prs.volume.date)}</small></div>}
            {stats.prs.maxReps && <div className="card pr"><small>Max. Wdh.</small><strong>{stats.prs.maxReps.value}</strong><small>{fmtDate(stats.prs.maxReps.date)}</small></div>}
          </div>
          <h2>Verlauf</h2>
          <ul className="list cards">
            {[...grouped.entries()].map(([wid, g]) => (
              <li key={wid} className="card">
                <Link to={`/verlauf/${wid}`}><strong>{g.name}</strong> <small>{fmtDate(g.date)}</small></Link>
                <small>{g.sets.join(' · ')}</small>
              </li>
            ))}
          </ul>
        </>
      )}

      {editing && <ExerciseForm initial={ex} onCancel={() => setEditing(false)} onSaved={async () => { await reload(); setEditing(false); }} />}
    </div>
  );
}
