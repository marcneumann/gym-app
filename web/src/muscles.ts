import type { MuscleId } from './types';

export const MUSCLES: { id: MuscleId; label: string; group: string }[] = [
  { id: 'chest', label: 'Brust', group: 'Oberkörper' },
  { id: 'front_delts', label: 'Vordere Schulter', group: 'Oberkörper' },
  { id: 'side_delts', label: 'Seitliche Schulter', group: 'Oberkörper' },
  { id: 'rear_delts', label: 'Hintere Schulter', group: 'Oberkörper' },
  { id: 'traps', label: 'Trapez / Nacken', group: 'Oberkörper' },
  { id: 'lats', label: 'Latissimus (breiter Rücken)', group: 'Oberkörper' },
  { id: 'lower_back', label: 'Unterer Rücken', group: 'Oberkörper' },
  { id: 'biceps', label: 'Bizeps', group: 'Arme' },
  { id: 'triceps', label: 'Trizeps', group: 'Arme' },
  { id: 'forearms', label: 'Unterarme', group: 'Arme' },
  { id: 'abs', label: 'Bauch', group: 'Core' },
  { id: 'obliques', label: 'Seitliche Bauchmuskeln', group: 'Core' },
  { id: 'glutes', label: 'Gesäß', group: 'Beine' },
  { id: 'quads', label: 'Oberschenkel vorne (Quadrizeps)', group: 'Beine' },
  { id: 'hamstrings', label: 'Oberschenkel hinten (Beinbeuger)', group: 'Beine' },
  { id: 'adductors', label: 'Adduktoren (Innenseite)', group: 'Beine' },
  { id: 'calves', label: 'Waden', group: 'Beine' },
];

export const MUSCLE_LABEL = Object.fromEntries(MUSCLES.map((m) => [m.id, m.label])) as Record<MuscleId, string>;

export const EQUIPMENT = ['Langhantel', 'Kurzhantel', 'Kabel', 'Maschine', 'Körpergewicht', 'Kettlebell', 'Smith-Maschine', 'SZ-Stange', 'Sonstiges'];

type Shape =
  | { m: MuscleId; t: 'e'; cx: number; cy: number; rx: number; ry: number; rot?: number }
  | { m: MuscleId; t: 'p'; d: string };

// Vereinfachte Körperdarstellung (viewBox 0 0 200 420)
export const FRONT: Shape[] = [
  { m: 'traps', t: 'p', d: 'M92 58 L100 56 L108 58 L120 70 L100 66 L80 70 Z' },
  { m: 'front_delts', t: 'e', cx: 66, cy: 84, rx: 10, ry: 13 },
  { m: 'front_delts', t: 'e', cx: 134, cy: 84, rx: 10, ry: 13 },
  { m: 'side_delts', t: 'e', cx: 54, cy: 90, rx: 7, ry: 12 },
  { m: 'side_delts', t: 'e', cx: 146, cy: 90, rx: 7, ry: 12 },
  { m: 'chest', t: 'e', cx: 84, cy: 106, rx: 17, ry: 15, rot: 8 },
  { m: 'chest', t: 'e', cx: 116, cy: 106, rx: 17, ry: 15, rot: -8 },
  { m: 'biceps', t: 'e', cx: 50, cy: 130, rx: 8, ry: 20, rot: 4 },
  { m: 'biceps', t: 'e', cx: 150, cy: 130, rx: 8, ry: 20, rot: -4 },
  { m: 'forearms', t: 'e', cx: 44, cy: 178, rx: 7.5, ry: 26, rot: 4 },
  { m: 'forearms', t: 'e', cx: 156, cy: 178, rx: 7.5, ry: 26, rot: -4 },
  { m: 'abs', t: 'p', d: 'M89 124 Q100 120 111 124 L110 184 Q100 192 90 184 Z' },
  { m: 'obliques', t: 'e', cx: 78, cy: 156, rx: 7, ry: 28, rot: 6 },
  { m: 'obliques', t: 'e', cx: 122, cy: 156, rx: 7, ry: 28, rot: -6 },
  { m: 'quads', t: 'e', cx: 83, cy: 268, rx: 17, ry: 52, rot: 3 },
  { m: 'quads', t: 'e', cx: 117, cy: 268, rx: 17, ry: 52, rot: -3 },
  { m: 'adductors', t: 'e', cx: 96, cy: 252, rx: 5, ry: 34 },
  { m: 'adductors', t: 'e', cx: 104, cy: 252, rx: 5, ry: 34 },
  { m: 'calves', t: 'e', cx: 79, cy: 360, rx: 10, ry: 30 },
  { m: 'calves', t: 'e', cx: 121, cy: 360, rx: 10, ry: 30 },
];

export const BACK: Shape[] = [
  { m: 'traps', t: 'p', d: 'M100 56 L120 68 L128 80 L100 124 L72 80 L80 68 Z' },
  { m: 'rear_delts', t: 'e', cx: 66, cy: 84, rx: 10, ry: 13 },
  { m: 'rear_delts', t: 'e', cx: 134, cy: 84, rx: 10, ry: 13 },
  { m: 'side_delts', t: 'e', cx: 54, cy: 90, rx: 7, ry: 12 },
  { m: 'side_delts', t: 'e', cx: 146, cy: 90, rx: 7, ry: 12 },
  { m: 'lats', t: 'e', cx: 80, cy: 136, rx: 13, ry: 30, rot: 14 },
  { m: 'lats', t: 'e', cx: 120, cy: 136, rx: 13, ry: 30, rot: -14 },
  { m: 'triceps', t: 'e', cx: 50, cy: 130, rx: 8, ry: 21, rot: 4 },
  { m: 'triceps', t: 'e', cx: 150, cy: 130, rx: 8, ry: 21, rot: -4 },
  { m: 'forearms', t: 'e', cx: 44, cy: 178, rx: 7.5, ry: 26, rot: 4 },
  { m: 'forearms', t: 'e', cx: 156, cy: 178, rx: 7.5, ry: 26, rot: -4 },
  { m: 'lower_back', t: 'e', cx: 100, cy: 172, rx: 15, ry: 17 },
  { m: 'glutes', t: 'e', cx: 85, cy: 216, rx: 17, ry: 17 },
  { m: 'glutes', t: 'e', cx: 115, cy: 216, rx: 17, ry: 17 },
  { m: 'hamstrings', t: 'e', cx: 83, cy: 280, rx: 16, ry: 46, rot: 2 },
  { m: 'hamstrings', t: 'e', cx: 117, cy: 280, rx: 16, ry: 46, rot: -2 },
  { m: 'adductors', t: 'e', cx: 98, cy: 262, rx: 3.5, ry: 26 },
  { m: 'adductors', t: 'e', cx: 102, cy: 262, rx: 3.5, ry: 26 },
  { m: 'calves', t: 'e', cx: 79, cy: 358, rx: 11, ry: 30 },
  { m: 'calves', t: 'e', cx: 121, cy: 358, rx: 11, ry: 30 },
];
export type { Shape };
