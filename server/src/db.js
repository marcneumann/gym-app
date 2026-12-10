import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { SEED_EXERCISES } from './seed.js';

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS exercise (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      equipment TEXT NOT NULL DEFAULT 'Sonstiges',
      primary_muscles TEXT NOT NULL DEFAULT '[]',
      secondary_muscles TEXT NOT NULL DEFAULT '[]',
      is_favorite INTEGER NOT NULL DEFAULT 0,
      is_custom INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS workout (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL DEFAULT 'Training',
      started_at TEXT NOT NULL,
      ended_at TEXT,
      notes TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS workout_exercise (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_id INTEGER NOT NULL REFERENCES workout(id) ON DELETE CASCADE,
      exercise_id INTEGER NOT NULL REFERENCES exercise(id),
      position INTEGER NOT NULL,
      superset_group INTEGER,
      rest_seconds INTEGER NOT NULL DEFAULT 90,
      note TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS sets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_exercise_id INTEGER NOT NULL REFERENCES workout_exercise(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      weight REAL,
      reps INTEGER,
      type TEXT NOT NULL DEFAULT 'normal',
      done INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS routine (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      data TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_we_workout ON workout_exercise(workout_id);
    CREATE INDEX IF NOT EXISTS idx_we_exercise ON workout_exercise(exercise_id);
    CREATE INDEX IF NOT EXISTS idx_sets_we ON sets(workout_exercise_id);
  `);

  const count = db.prepare('SELECT COUNT(*) AS c FROM exercise WHERE is_custom = 0').get().c;
  if (count === 0) seedExercises(db);
  return db;
}

export function seedExercises(db) {
  const ins = db.prepare(
    'INSERT INTO exercise (name, equipment, primary_muscles, secondary_muscles) VALUES (?, ?, ?, ?)'
  );
  db.exec('BEGIN');
  try {
    for (const [name, equipment, primary, secondary] of SEED_EXERCISES) {
      ins.run(name, equipment, JSON.stringify(primary), JSON.stringify(secondary));
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function tx(db, fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
