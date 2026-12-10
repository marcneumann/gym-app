import { useEffect, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import MuscleMap from '../components/MuscleMap';
import { fmtNum, fmtShort, fmtVolume } from '../lib';
import { MUSCLES } from '../muscles';
import type { Overview } from '../types';

export default function Stats() {
  const [days, setDays] = useState(7);
  const [ov, setOv] = useState<Overview | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { api.overview(days, 12).then(setOv).catch(() => {}); }, [days]);

  const rows = MUSCLES.map((m) => ({ ...m, sets: ov?.muscleSets[m.id] ?? 0 })).sort((a, b) => b.sets - a.sets);
  const max = Math.max(1, ...rows.map((r) => r.sets));
  const untrained = rows.filter((r) => r.sets === 0);
  const weeks = (ov?.weeks ?? []).map((w) => ({ ...w, label: fmtShort(w.week) }));

  async function onImport(f: File | undefined) {
    if (!f) return;
    if (!confirm('Alle bestehenden Daten werden durch das Backup ersetzt. Fortfahren?')) return;
    try {
      await api.importData(JSON.parse(await f.text()));
      alert('Import erfolgreich. Seite wird neu geladen.');
      location.reload();
    } catch (e) { alert('Import fehlgeschlagen: ' + (e as Error).message); }
  }

  return (
    <div className="page">
      <h1>Statistik</h1>
      <div className="stat-tiles">
        <div className="card pr"><small>Trainings gesamt</small><strong>{ov?.totalWorkouts ?? '–'}</strong></div>
        <div className="card pr"><small>Letzte {days} Tage</small><strong>{ov?.periodWorkouts ?? '–'}</strong></div>
      </div>

      <h2>Trainierte Muskeln</h2>
      <div className="chips">
        {[7, 14, 30].map((d) => <button key={d} className={`chip ${days === d ? 'on' : ''}`} onClick={() => setDays(d)}>{d} Tage</button>)}
      </div>
      <div className="card">
        <MuscleMap intensity={ov?.muscleSets} max={Math.max(max, 6)} />
        <p className="muted small">Je dunkler, desto mehr Arbeitssätze (Primärmuskel = 1 Satz, Sekundär = ½ Satz).</p>
        <ul className="bars">
          {rows.filter((r) => r.sets > 0).map((r) => (
            <li key={r.id}><span>{r.label}</span><div><i style={{ width: `${(r.sets / max) * 100}%` }} /></div><b>{fmtNum(r.sets)}</b></li>
          ))}
        </ul>
        {ov && untrained.length > 0 && (
          <p className="hint"><strong>Noch nicht trainiert:</strong> {untrained.map((u) => u.label).join(', ')}</p>
        )}
      </div>

      <h2>Trainings pro Woche</h2>
      <div className="card chart">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={weeks}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" stroke="var(--muted)" fontSize={11} />
            <YAxis allowDecimals={false} stroke="var(--muted)" fontSize={12} width={28} />
            <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)' }} formatter={(v) => [v, 'Trainings']} labelFormatter={(l) => `Woche ab ${l}`} />
            <Bar dataKey="workouts" fill="var(--accent)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <h2>Volumen pro Woche</h2>
      <div className="card chart">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={weeks}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" stroke="var(--muted)" fontSize={11} />
            <YAxis stroke="var(--muted)" fontSize={12} width={44} />
            <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)' }} formatter={(v) => [fmtVolume(Number(v)), 'Volumen']} labelFormatter={(l) => `Woche ab ${l}`} />
            <Bar dataKey="volume" fill="var(--accent2)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <h2>Daten</h2>
      <div className="card row">
        <a className="btn ghost" href="/api/export" download>Backup exportieren</a>
        <button className="btn ghost" onClick={() => file.current?.click()}>Backup importieren</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
      </div>
    </div>
  );
}
