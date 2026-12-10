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
