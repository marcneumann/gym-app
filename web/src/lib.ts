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

/* ---------- Supersatz-Helfer (rein, auf Übungslisten) ---------- */
type SS = { superset_group: number | null };

export function ssNormalize<T extends SS>(exs: T[]): T[] {
  const counts = new Map<number, number>();
  exs.forEach((e) => e.superset_group !== null && counts.set(e.superset_group, (counts.get(e.superset_group) || 0) + 1));
  return exs.map((e) => (e.superset_group !== null && (counts.get(e.superset_group) || 0) < 2 ? { ...e, superset_group: null } : e));
}

const nextGroup = (exs: SS[]) => Math.max(0, ...exs.map((e) => e.superset_group ?? 0)) + 1;

export function ssJoinNext<T extends SS>(list: T[], i: number): T[] {
  const exs = list.map((e) => ({ ...e }));
  const a = exs[i], b = exs[i + 1];
  if (!b) return list;
  const g = a.superset_group ?? nextGroup(exs);
  const old = b.superset_group;
  a.superset_group = g;
  exs.forEach((e) => { if (e === b || (old !== null && e.superset_group === old)) e.superset_group = g; });
  return ssNormalize(exs);
}

export function ssUnlink<T extends SS>(list: T[], i: number): T[] {
  const exs = list.map((e) => ({ ...e }));
  const g = exs[i].superset_group;
  if (g === null) return list;
  const newG = nextGroup(exs);
  exs[i].superset_group = null;
  for (let j = i + 1; j < exs.length && exs[j].superset_group === g; j++) exs[j].superset_group = newG;
  return ssNormalize(exs);
}

export function ssMove<T extends SS>(list: T[], i: number, d: -1 | 1): T[] {
  const exs = [...list];
  const j = i + d;
  if (j < 0 || j >= exs.length) return list;
  [exs[i], exs[j]] = [exs[j], exs[i]];
  // Gruppen müssen zusammenhängend bleiben, sonst auflösen
  const seen = new Set<number>(); const broken = new Set<number>(); let prev: number | null = null;
  for (const e of exs) {
    const g = e.superset_group;
    if (g !== null && g !== prev && seen.has(g)) broken.add(g);
    if (g !== null) seen.add(g);
    prev = g;
  }
  return ssNormalize(exs.map((e) => (e.superset_group !== null && broken.has(e.superset_group) ? { ...e, superset_group: null } : e)));
}
