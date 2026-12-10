export type MuscleId =
  | 'chest' | 'front_delts' | 'side_delts' | 'rear_delts' | 'biceps' | 'triceps' | 'forearms'
  | 'abs' | 'obliques' | 'traps' | 'lats' | 'lower_back' | 'glutes' | 'quads' | 'hamstrings'
  | 'adductors' | 'calves';

export interface Exercise {
  id: number;
  name: string;
  equipment: string;
  primary_muscles: MuscleId[];
  secondary_muscles: MuscleId[];
  is_favorite: boolean;
  is_custom: boolean;
}

export type SetType = 'normal' | 'warmup';

export interface WSet {
  uid: string;
  weight: number | null;
  reps: number | null;
  type: SetType;
  done: boolean;
}

export interface WExercise {
  uid: string;
  exercise_id: number;
  superset_group: number | null;
  rest_seconds: number;
  note: string;
  sets: WSet[];
}

export interface Workout {
  id: number;
  name: string;
  started_at: string;
  ended_at: string | null;
  notes: string;
  exercises: WExercise[];
}

export interface Routine {
  id: number;
  name: string;
  exercises: Omit<WExercise, 'uid'>[];
}

export interface WorkoutSummary {
  id: number;
  name: string;
  started_at: string;
  ended_at: string;
  exercise_names: string[];
  sets: number;
  volume: number;
  primary: MuscleId[];
}

export interface StatPoint {
  workout_id: number;
  date: string;
  maxWeight: number;
  est1RM: number;
  volume: number;
  maxReps: number;
  sets: number;
}
export interface Pr { value: number; date: string }
export interface ExerciseStats {
  points: StatPoint[];
  prs: { maxWeight: Pr | null; est1RM: Pr | null; volume: Pr | null; maxReps: Pr | null };
  history: { workout_id: number; workout_name: string; date: string; weight: number | null; reps: number | null; type: string }[];
}

export interface Overview {
  weeks: { week: string; workouts: number; volume: number; sets: number }[];
  muscleSets: Partial<Record<MuscleId, number>>;
  periodDays: number;
  periodWorkouts: number;
  totalWorkouts: number;
}
