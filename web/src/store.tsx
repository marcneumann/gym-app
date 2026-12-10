import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import { hydrate, newExercise, uid } from './lib';
import type { Exercise, WExercise, Workout } from './types';

/* ---------------- Übungen ---------------- */
interface ExCtx {
  exercises: Exercise[];
  byId: Map<number, Exercise>;
  reload: () => Promise<void>;
  toggleFavorite: (id: number) => Promise<void>;
  loading: boolean;
}
const ExercisesContext = createContext<ExCtx>(null!);
export const useExercises = () => useContext(ExercisesContext);

/* ---------------- Pausentimer ---------------- */
interface TimerCtx {
  endsAt: number | null;
  total: number;
  remaining: number;
  start: (seconds: number) => void;
  add: (delta: number) => void;
  stop: () => void;
}
const TimerContext = createContext<TimerCtx>(null!);
export const useTimer = () => useContext(TimerContext);

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.2);
    });
  } catch { /* Audio nicht verfügbar */ }
  if ('vibrate' in navigator) navigator.vibrate?.([300, 120, 300]);
}

/* ---------------- Aktives Training ---------------- */
interface WorkoutCtx {
  workout: Workout | null;
  loaded: boolean;
  saving: boolean;
  start: (name: string, exercises?: Omit<WExercise, 'uid'>[]) => Promise<void>;
  update: (fn: (w: Workout) => Workout) => void;
  finish: () => Promise<number | null>;
  discard: () => Promise<void>;
}
const WorkoutContext = createContext<WorkoutCtx>(null!);
export const useWorkout = () => useContext(WorkoutContext);

export function Providers({ children }: { children: ReactNode }) {
  /* Übungen */
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setExercises(await api.exercises());
    setLoading(false);
  }, []);
  useEffect(() => { reload().catch(() => setLoading(false)); }, [reload]);
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const toggleFavorite = useCallback(async (id: number) => {
    const cur = exercises.find((e) => e.id === id);
    if (!cur) return;
    setExercises((xs) => xs.map((e) => (e.id === id ? { ...e, is_favorite: !e.is_favorite } : e)));
    try { await api.updateExercise(id, { is_favorite: !cur.is_favorite }); } catch { await reload(); }
  }, [exercises, reload]);

  /* Timer */
  const [endsAt, setEndsAt] = useState<number | null>(() => {
    const v = Number(localStorage.getItem('timerEndsAt'));
    return v > Date.now() ? v : null;
  });
  const [total, setTotal] = useState(() => Number(localStorage.getItem('timerTotal')) || 0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [endsAt]);
  useEffect(() => {
    if (endsAt !== null && now >= endsAt) {
      beep();
      setEndsAt(null);
      localStorage.removeItem('timerEndsAt');
    }
  }, [now, endsAt]);
  const start = useCallback((seconds: number) => {
    const e = Date.now() + seconds * 1000;
    setEndsAt(e); setTotal(seconds); setNow(Date.now());
    localStorage.setItem('timerEndsAt', String(e));
    localStorage.setItem('timerTotal', String(seconds));
  }, []);
  const add = useCallback((delta: number) => {
    setEndsAt((cur) => {
      if (cur === null) return cur;
      const e = Math.max(Date.now() + 1000, cur + delta * 1000);
      localStorage.setItem('timerEndsAt', String(e));
      return e;
    });
    setTotal((t) => Math.max(1, t + delta));
  }, []);
  const stop = useCallback(() => { setEndsAt(null); localStorage.removeItem('timerEndsAt'); }, []);
  const remaining = endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000));
  const timer = useMemo(() => ({ endsAt, total, remaining, start, add, stop }), [endsAt, total, remaining, start, add, stop]);

  /* Aktives Training mit Autosave */
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const dirty = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Workout | null>(null);
  latest.current = workout;

  useEffect(() => {
    api.activeWorkout().then((w) => { if (w) setWorkout(hydrate(w)); }).catch(() => {}).finally(() => setLoaded(true));
  }, []);

  const flush = useCallback(async () => {
    const w = latest.current;
    if (!w || !dirty.current) return;
    dirty.current = false;
    setSaving(true);
    try { await api.saveWorkout(w); } catch { dirty.current = true; } finally { setSaving(false); }
  }, []);

  const update = useCallback((fn: (w: Workout) => Workout) => {
    setWorkout((w) => (w ? fn(w) : w));
    dirty.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 500);
  }, [flush]);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [flush]);

  const startWorkout = useCallback(async (name: string, exs: Omit<WExercise, 'uid'>[] = []) => {
    const w = await api.startWorkout(name, exs.map((e) => ({
      ...e,
      sets: e.sets.map((s) => ({ weight: s.weight, reps: s.reps, type: s.type, done: false })),
    })));
    setWorkout(hydrate(w));
  }, []);

  const finish = useCallback(async () => {
    const w = latest.current;
    if (!w) return null;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    // Leere, nicht erledigte Sätze entfernen; Übungen ohne Sätze entfernen
    const cleaned: Workout = {
      ...w,
      ended_at: new Date().toISOString(),
      exercises: w.exercises
        .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
        .filter((e) => e.sets.length > 0),
    };
    await api.saveWorkout(cleaned);
    dirty.current = false;
    setWorkout(null);
    timer.stop();
    return cleaned.id;
  }, [timer]);

  const discard = useCallback(async () => {
    const w = latest.current;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    dirty.current = false;
    setWorkout(null);
    timer.stop();
    if (w) await api.deleteWorkout(w.id);
  }, [timer]);

  const wctx = useMemo(() => ({ workout, loaded, saving, start: startWorkout, update, finish, discard }),
    [workout, loaded, saving, startWorkout, update, finish, discard]);

  return (
    <ExercisesContext.Provider value={{ exercises, byId, reload, toggleFavorite, loading }}>
      <TimerContext.Provider value={timer}>
        <WorkoutContext.Provider value={wctx}>{children}</WorkoutContext.Provider>
      </TimerContext.Provider>
    </ExercisesContext.Provider>
  );
}

export { newExercise, uid };
