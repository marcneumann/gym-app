import type { Exercise, ExerciseStats, Overview, Routine, Workout, WorkoutSummary, MuscleId } from './types';

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch('/api' + url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).error || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return res.json();
}

export interface ExerciseInput {
  name: string;
  equipment: string;
  primary_muscles: MuscleId[];
  secondary_muscles: MuscleId[];
}

export const api = {
  exercises: () => req<Exercise[]>('GET', '/exercises'),
  createExercise: (e: ExerciseInput) => req<Exercise>('POST', '/exercises', e),
  updateExercise: (id: number, e: Partial<ExerciseInput> & { is_favorite?: boolean }) => req<Exercise>('PUT', `/exercises/${id}`, e),
  deleteExercise: (id: number) => req<{ deleted?: boolean; archived?: boolean }>('DELETE', `/exercises/${id}`),
  exerciseStats: (id: number) => req<ExerciseStats>('GET', `/exercises/${id}/stats`),
  lastSets: (id: number) => req<{ date?: string; sets: { weight: number | null; reps: number | null; type: string }[] }>('GET', `/exercises/${id}/last`),
  activeWorkout: () => req<Workout | null>('GET', '/workouts/active'),
  workouts: () => req<WorkoutSummary[]>('GET', '/workouts'),
  workout: (id: number) => req<Workout>('GET', `/workouts/${id}`),
  startWorkout: (name: string, exercises: unknown[] = []) => req<Workout>('POST', '/workouts', { name, exercises }),
  saveWorkout: (w: unknown & { id: number }) => req<Workout>('PUT', `/workouts/${w.id}`, w),
  deleteWorkout: (id: number) => req<{ ok: boolean }>('DELETE', `/workouts/${id}`),
  routines: () => req<Routine[]>('GET', '/routines'),
  createRoutine: (name: string, exercises: unknown[]) => req<Routine>('POST', '/routines', { name, exercises }),
  updateRoutine: (id: number, name: string, exercises: unknown[]) => req<Routine>('PUT', `/routines/${id}`, { name, exercises }),
  deleteRoutine: (id: number) => req<{ ok: boolean }>('DELETE', `/routines/${id}`),
  overview: (days = 7, weeks = 12) => req<Overview>('GET', `/stats/overview?days=${days}&weeks=${weeks}`),
  importData: (data: unknown) => req<{ ok: boolean }>('POST', '/import', data),
};
