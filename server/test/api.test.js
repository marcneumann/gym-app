import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { buildApp } from '../src/app.js';
import { estimate1RM } from '../src/stats.js';

const mk = () => buildApp(openDb(':memory:'));

test('1RM nach Epley', () => {
  assert.equal(estimate1RM(100, 1), 100);
  assert.equal(Math.round(estimate1RM(100, 10)), 133);
  assert.equal(estimate1RM(0, 10), 0);
});

test('Seed enthält viele Übungen', async () => {
  const app = mk();
  const ex = (await app.inject('/api/exercises')).json();
  assert.ok(ex.length >= 100);
  assert.ok(ex.every((e) => e.primary_muscles.length > 0));
});

test('Eigene Übung, Favorit, Löschen', async () => {
  const app = mk();
  const bad = await app.inject({ method: 'POST', url: '/api/exercises', payload: { name: 'X', primary_muscles: [] } });
  assert.equal(bad.statusCode, 400);
  const c = (await app.inject({ method: 'POST', url: '/api/exercises', payload: { name: 'Meine Übung', equipment: 'Kabel', primary_muscles: ['lats'], secondary_muscles: ['biceps'] } })).json();
  assert.equal(c.is_custom, true);
  const f = (await app.inject({ method: 'PUT', url: `/api/exercises/${c.id}`, payload: { is_favorite: true } })).json();
  assert.equal(f.is_favorite, true);
  const d = (await app.inject({ method: 'DELETE', url: `/api/exercises/${c.id}` })).json();
  assert.equal(d.deleted, true);
});

test('Workout mit Supersatz speichern, abschließen, Stats', async () => {
  const app = mk();
  const w = (await app.inject({ method: 'POST', url: '/api/workouts', payload: { name: 'Push' } })).json();
  const tree = {
    ...w,
    exercises: [
      { exercise_id: 1, superset_group: 1, rest_seconds: 60, sets: [{ weight: 100, reps: 5, type: 'normal', done: true }, { weight: 60, reps: 10, type: 'warmup', done: true }] },
      { exercise_id: 2, superset_group: 1, rest_seconds: 60, sets: [{ weight: 50, reps: 8, type: 'normal', done: true }] },
    ],
    ended_at: new Date().toISOString(),
  };
  const saved = (await app.inject({ method: 'PUT', url: `/api/workouts/${w.id}`, payload: tree })).json();
  assert.equal(saved.exercises[0].superset_group, 1);
  assert.equal(saved.exercises[1].superset_group, 1);
  assert.equal((await app.inject('/api/workouts/active')).json(), null);
  const st = (await app.inject('/api/exercises/1/stats')).json();
  assert.equal(st.points.length, 1);
  assert.equal(st.points[0].volume, 500); // Aufwärmsatz zählt nicht
  assert.equal(st.prs.maxWeight.value, 100);
  const last = (await app.inject('/api/exercises/1/last')).json();
  assert.equal(last.sets.length, 2);
  const ov = (await app.inject('/api/stats/overview')).json();
  assert.equal(ov.totalWorkouts, 1);
  assert.ok(ov.muscleSets.chest >= 1);
});

test('Export/Import Rundlauf', async () => {
  const app = mk();
  await app.inject({ method: 'POST', url: '/api/routines', payload: { name: 'R1', exercises: [] } });
  const dump = (await app.inject('/api/export')).json();
  const app2 = mk();
  const r = await app2.inject({ method: 'POST', url: '/api/import', payload: dump });
  assert.equal(r.statusCode, 200);
  assert.equal((await app2.inject('/api/routines')).json().length, 1);
});
