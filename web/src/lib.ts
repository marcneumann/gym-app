import type { Workout, WExercise } from './types';

let n = 0;
export const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
export const fmtShort = (iso: string) =>
  new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export function fmtDuration(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

export const fmtNum = (v: number | null | undefined) =>
  v === null || v === undefined ? '' : String(Math.round(v * 100) / 100).replace('.', ',');

export const fmtVolume = (kg: number) => (kg >= 10000 ? `${(kg / 1000).toFixed(1).replace('.', ',')} t` : `${Math.round(kg).toLocaleString('de-DE')} kg`);

export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (t === '') return null;
  const v = Number(t);
  return Number.isFinite(v) && v >= 0 ? v : null;
}

/** Server-Baum -> Client-Zustand (mit uids). */
export function hydrate(w: Workout): Workout {
  return {
    ...w,
    exercises: w.exercises.map((e) => ({
      ...e,
      uid: uid(),
      sets: e.sets.map((s) => ({ ...s, uid: uid() })),
    })),
  };
}

export function newExercise(exercise_id: number, rest = 90): WExercise {
  return {
    uid: uid(),
    exercise_id,
    superset_group: null,
    rest_seconds: rest,
    note: '',
    sets: [{ uid: uid(), weight: null, reps: null, type: 'normal', done: false }],
  };
}

/** Buchstaben-Label für Supersatz-Gruppen: A1, A2, B1 ... */
export function supersetLabels(exs: WExercise[]): Map<string, string> {
  const out = new Map<string, string>();
  const order: number[] = [];
  const counts = new Map<number, number>();
  for (const e of exs) {
    if (e.superset_group == null) continue;
    if (!order.includes(e.superset_group)) order.push(e.superset_group);
    const c = (counts.get(e.superset_group) || 0) + 1;
    counts.set(e.superset_group, c);
    out.set(e.uid, `${String.fromCharCode(65 + order.indexOf(e.superset_group))}${c}`);
  }
  return out;
}

export function pad(date: string) {
  return date;
}
