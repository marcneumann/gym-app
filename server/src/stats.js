// Reine Berechnungsfunktionen für Statistiken.

/** Geschätztes 1RM nach Epley. */
export function estimate1RM(weight, reps) {
  if (!weight || !reps || weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export function setVolume(s) {
  return (s.weight || 0) * (s.reps || 0);
}

const round1 = (n) => Math.round(n * 10) / 10;

/**
 * rows: { workout_id, date, weight, reps }[] – nur erledigte Arbeitssätze, nach Datum sortiert.
 * Liefert je Training einen Datenpunkt und die Bestleistungen.
 */
export function exerciseSeries(rows) {
  const byWorkout = new Map();
  for (const r of rows) {
    let p = byWorkout.get(r.workout_id);
    if (!p) {
      p = { workout_id: r.workout_id, date: r.date, maxWeight: 0, est1RM: 0, volume: 0, maxReps: 0, sets: 0, bestSet: null };
      byWorkout.set(r.workout_id, p);
    }
    const e1 = estimate1RM(r.weight, r.reps);
    p.sets += 1;
    p.volume += setVolume(r);
    p.maxWeight = Math.max(p.maxWeight, r.weight || 0);
    p.maxReps = Math.max(p.maxReps, r.reps || 0);
    if (e1 > p.est1RM) {
      p.est1RM = e1;
      p.bestSet = { weight: r.weight, reps: r.reps };
    } else if (!p.bestSet) {
      p.bestSet = { weight: r.weight, reps: r.reps };
    }
  }
  const points = [...byWorkout.values()].map((p) => ({
    ...p,
    est1RM: round1(p.est1RM),
    volume: Math.round(p.volume),
  }));
  const prs = {
    maxWeight: points.reduce((m, p) => (p.maxWeight > (m?.value ?? 0) ? { value: p.maxWeight, date: p.date } : m), null),
    est1RM: points.reduce((m, p) => (p.est1RM > (m?.value ?? 0) ? { value: p.est1RM, date: p.date } : m), null),
    volume: points.reduce((m, p) => (p.volume > (m?.value ?? 0) ? { value: p.volume, date: p.date } : m), null),
    maxReps: points.reduce((m, p) => (p.maxReps > (m?.value ?? 0) ? { value: p.maxReps, date: p.date } : m), null),
  };
  return { points, prs };
}

/** Montag 00:00 der Woche (lokale Serverzeit) als YYYY-MM-DD. */
export function weekStart(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7; // Mo=0
  d.setDate(d.getDate() - day);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

/** Sätze pro Muskelgruppe: Primär = 1, Sekundär = 0.5. */
export function muscleSets(items) {
  const out = {};
  for (const it of items) {
    for (const m of it.primary) out[m] = (out[m] || 0) + it.sets;
    for (const m of it.secondary) out[m] = (out[m] || 0) + it.sets * 0.5;
  }
  return out;
}
