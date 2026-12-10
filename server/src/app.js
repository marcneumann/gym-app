import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fs from 'node:fs';
import { tx } from './db.js';
import { exerciseSeries, muscleSets, weekStart } from './stats.js';

const parseJson = (s) => {
  try { return JSON.parse(s); } catch { return []; }
};

const toExercise = (r) => ({
  id: r.id,
  name: r.name,
  equipment: r.equipment,
  primary_muscles: parseJson(r.primary_muscles),
  secondary_muscles: parseJson(r.secondary_muscles),
  is_favorite: !!r.is_favorite,
  is_custom: !!r.is_custom,
  archived: !!r.archived,
});

const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

export function buildApp(db, { staticDir } = {}) {
  const app = Fastify({ logger: false, bodyLimit: 50 * 1024 * 1024 });

  // ---------- Workout-Helfer ----------
  function loadWorkout(id) {
    const w = db.prepare('SELECT * FROM workout WHERE id = ?').get(id);
    if (!w) return null;
    const wes = db.prepare('SELECT * FROM workout_exercise WHERE workout_id = ? ORDER BY position').all(id);
    const getSets = db.prepare('SELECT * FROM sets WHERE workout_exercise_id = ? ORDER BY position');
    return {
      id: w.id,
      name: w.name,
      started_at: w.started_at,
      ended_at: w.ended_at,
      notes: w.notes,
      exercises: wes.map((we) => ({
        exercise_id: we.exercise_id,
        superset_group: we.superset_group,
        rest_seconds: we.rest_seconds,
        note: we.note,
        sets: getSets.all(we.id).map((s) => ({
          weight: s.weight,
          reps: s.reps,
          type: s.type,
          done: !!s.done,
        })),
      })),
    };
  }

  function saveWorkoutTree(id, t) {
    tx(db, () => {
      db.prepare('UPDATE workout SET name = ?, started_at = ?, ended_at = ?, notes = ? WHERE id = ?').run(
        String(t.name || 'Training'),
        t.started_at,
        t.ended_at ?? null,
        String(t.notes || ''),
        id
      );
      db.prepare('DELETE FROM workout_exercise WHERE workout_id = ?').run(id);
      const insWe = db.prepare(
        'INSERT INTO workout_exercise (workout_id, exercise_id, position, superset_group, rest_seconds, note) VALUES (?,?,?,?,?,?)'
      );
      const insSet = db.prepare(
        'INSERT INTO sets (workout_exercise_id, position, weight, reps, type, done) VALUES (?,?,?,?,?,?)'
      );
      (t.exercises || []).forEach((ex, i) => {
        const r = insWe.run(id, ex.exercise_id, i, ex.superset_group ?? null, ex.rest_seconds ?? 90, String(ex.note || ''));
        (ex.sets || []).forEach((s, j) => {
          insSet.run(r.lastInsertRowid, j, num(s.weight), num(s.reps), s.type || 'normal', s.done ? 1 : 0);
        });
      });
    });
  }

  // ---------- Übungen ----------
  app.get('/api/exercises', async () => {
    return db.prepare('SELECT * FROM exercise WHERE archived = 0 ORDER BY name COLLATE NOCASE').all().map(toExercise);
  });

  app.post('/api/exercises', async (req, reply) => {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (!name) return reply.code(400).send({ error: 'Name fehlt' });
    if (!Array.isArray(b.primary_muscles) || b.primary_muscles.length === 0)
      return reply.code(400).send({ error: 'Mindestens ein Primärmuskel nötig' });
    const r = db
      .prepare('INSERT INTO exercise (name, equipment, primary_muscles, secondary_muscles, is_custom) VALUES (?,?,?,?,1)')
      .run(name, String(b.equipment || 'Sonstiges'), JSON.stringify(b.primary_muscles), JSON.stringify(b.secondary_muscles || []));
    return toExercise(db.prepare('SELECT * FROM exercise WHERE id = ?').get(r.lastInsertRowid));
  });

  app.put('/api/exercises/:id', async (req, reply) => {
    const id = Number(req.params.id);
    const ex = db.prepare('SELECT * FROM exercise WHERE id = ?').get(id);
    if (!ex) return reply.code(404).send({ error: 'Nicht gefunden' });
    const b = req.body || {};
    if (b.is_favorite !== undefined) {
      db.prepare('UPDATE exercise SET is_favorite = ? WHERE id = ?').run(b.is_favorite ? 1 : 0, id);
    }
    if (ex.is_custom && (b.name !== undefined || b.primary_muscles || b.secondary_muscles || b.equipment)) {
      db.prepare('UPDATE exercise SET name = ?, equipment = ?, primary_muscles = ?, secondary_muscles = ? WHERE id = ?').run(
        String(b.name ?? ex.name).trim() || ex.name,
        String(b.equipment ?? ex.equipment),
        b.primary_muscles ? JSON.stringify(b.primary_muscles) : ex.primary_muscles,
        b.secondary_muscles ? JSON.stringify(b.secondary_muscles) : ex.secondary_muscles,
        id
      );
    }
    return toExercise(db.prepare('SELECT * FROM exercise WHERE id = ?').get(id));
  });

  app.delete('/api/exercises/:id', async (req, reply) => {
    const id = Number(req.params.id);
    const ex = db.prepare('SELECT * FROM exercise WHERE id = ?').get(id);
    if (!ex) return reply.code(404).send({ error: 'Nicht gefunden' });
    if (!ex.is_custom) return reply.code(400).send({ error: 'Standardübungen können nicht gelöscht werden' });
    const used = db.prepare('SELECT COUNT(*) AS c FROM workout_exercise WHERE exercise_id = ?').get(id).c;
    if (used > 0) {
      db.prepare('UPDATE exercise SET archived = 1 WHERE id = ?').run(id);
      return { archived: true };
    }
    db.prepare('DELETE FROM exercise WHERE id = ?').run(id);
    return { deleted: true };
  });

  const workingSetRows = (exerciseId, excludeActive = true) =>
    db
      .prepare(
        `SELECT w.id AS workout_id, w.started_at AS date, s.weight, s.reps
         FROM sets s
         JOIN workout_exercise we ON we.id = s.workout_exercise_id
         JOIN workout w ON w.id = we.workout_id
         WHERE we.exercise_id = ? AND s.done = 1 AND s.type != 'warmup'
           AND (s.weight IS NOT NULL OR s.reps IS NOT NULL)
           ${excludeActive ? 'AND w.ended_at IS NOT NULL' : ''}
         ORDER BY w.started_at, s.position`
      )
      .all(exerciseId);

  app.get('/api/exercises/:id/stats', async (req) => {
    const id = Number(req.params.id);
    const { points, prs } = exerciseSeries(workingSetRows(id));
    const history = db
      .prepare(
        `SELECT w.id AS workout_id, w.name AS workout_name, w.started_at AS date, s.weight, s.reps, s.type
         FROM sets s
         JOIN workout_exercise we ON we.id = s.workout_exercise_id
         JOIN workout w ON w.id = we.workout_id
         WHERE we.exercise_id = ? AND s.done = 1 AND w.ended_at IS NOT NULL
         ORDER BY w.started_at DESC, s.position`
      )
      .all(id);
    return { points, prs, history };
  });

  // Letzte Einheit dieser Übung (für Platzhalter im Logger)
  app.get('/api/exercises/:id/last', async (req) => {
    const id = Number(req.params.id);
    const last = db
      .prepare(
        `SELECT we.id, w.started_at FROM workout_exercise we
         JOIN workout w ON w.id = we.workout_id
         WHERE we.exercise_id = ? AND w.ended_at IS NOT NULL
         ORDER BY w.started_at DESC LIMIT 1`
      )
      .get(id);
    if (!last) return { sets: [] };
    const sets = db
      .prepare('SELECT weight, reps, type FROM sets WHERE workout_exercise_id = ? AND done = 1 ORDER BY position')
      .all(last.id);
    return { date: last.started_at, sets };
  });

  // ---------- Workouts ----------
  app.get('/api/workouts/active', async () => {
    const w = db.prepare('SELECT id FROM workout WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1').get();
    return w ? loadWorkout(w.id) : null;
  });

  app.get('/api/workouts', async () => {
    const ws = db.prepare('SELECT * FROM workout WHERE ended_at IS NOT NULL ORDER BY started_at DESC').all();
    const exRows = db
      .prepare(
        `SELECT we.workout_id, e.name, e.primary_muscles, e.secondary_muscles,
                (SELECT COUNT(*) FROM sets s WHERE s.workout_exercise_id = we.id AND s.done = 1 AND s.type != 'warmup') AS nsets,
                (SELECT COALESCE(SUM(s.weight * s.reps), 0) FROM sets s WHERE s.workout_exercise_id = we.id AND s.done = 1 AND s.type != 'warmup') AS volume
         FROM workout_exercise we JOIN exercise e ON e.id = we.exercise_id
         ORDER BY we.workout_id, we.position`
      )
      .all();
    const byW = new Map();
    for (const r of exRows) {
      if (!byW.has(r.workout_id)) byW.set(r.workout_id, []);
      byW.get(r.workout_id).push(r);
    }
    return ws.map((w) => {
      const rows = byW.get(w.id) || [];
      return {
        id: w.id,
        name: w.name,
        started_at: w.started_at,
        ended_at: w.ended_at,
        notes: w.notes,
        exercise_names: rows.map((r) => r.name),
        sets: rows.reduce((a, r) => a + r.nsets, 0),
        volume: Math.round(rows.reduce((a, r) => a + r.volume, 0)),
        primary: [...new Set(rows.flatMap((r) => parseJson(r.primary_muscles)))],
      };
    });
  });

  app.get('/api/workouts/:id', async (req, reply) => {
    const w = loadWorkout(Number(req.params.id));
    return w || reply.code(404).send({ error: 'Nicht gefunden' });
  });

  app.post('/api/workouts', async (req) => {
    const b = req.body || {};
    const existing = db.prepare('SELECT id FROM workout WHERE ended_at IS NULL').get();
    if (existing) return loadWorkout(existing.id); // Es gibt immer nur ein aktives Training
    const r = db
      .prepare('INSERT INTO workout (name, started_at) VALUES (?, ?)')
      .run(String(b.name || 'Training'), new Date().toISOString());
    const id = Number(r.lastInsertRowid);
    const w = loadWorkout(id);
    saveWorkoutTree(id, { ...w, exercises: b.exercises || [] });
    return loadWorkout(id);
  });

  app.put('/api/workouts/:id', async (req, reply) => {
    const id = Number(req.params.id);
    if (!db.prepare('SELECT id FROM workout WHERE id = ?').get(id)) return reply.code(404).send({ error: 'Nicht gefunden' });
    saveWorkoutTree(id, req.body);
    return loadWorkout(id);
  });

  app.delete('/api/workouts/:id', async (req) => {
    db.prepare('DELETE FROM workout WHERE id = ?').run(Number(req.params.id));
    return { ok: true };
  });

  // ---------- Vorlagen ----------
  const toRoutine = (r) => ({ id: r.id, name: r.name, exercises: parseJson(r.data), created_at: r.created_at });

  app.get('/api/routines', async () =>
    db.prepare('SELECT * FROM routine ORDER BY name COLLATE NOCASE').all().map(toRoutine)
  );
  app.post('/api/routines', async (req, reply) => {
    const b = req.body || {};
    if (!String(b.name || '').trim()) return reply.code(400).send({ error: 'Name fehlt' });
    const r = db
      .prepare('INSERT INTO routine (name, data, created_at) VALUES (?,?,?)')
      .run(String(b.name).trim(), JSON.stringify(b.exercises || []), new Date().toISOString());
    return toRoutine(db.prepare('SELECT * FROM routine WHERE id = ?').get(r.lastInsertRowid));
  });
  app.put('/api/routines/:id', async (req, reply) => {
    const id = Number(req.params.id);
    const b = req.body || {};
    const cur = db.prepare('SELECT * FROM routine WHERE id = ?').get(id);
    if (!cur) return reply.code(404).send({ error: 'Nicht gefunden' });
    db.prepare('UPDATE routine SET name = ?, data = ? WHERE id = ?').run(
      String(b.name ?? cur.name),
      b.exercises ? JSON.stringify(b.exercises) : cur.data,
      id
    );
    return toRoutine(db.prepare('SELECT * FROM routine WHERE id = ?').get(id));
  });
  app.delete('/api/routines/:id', async (req) => {
    db.prepare('DELETE FROM routine WHERE id = ?').run(Number(req.params.id));
    return { ok: true };
  });

  // ---------- Statistik-Übersicht ----------
  app.get('/api/stats/overview', async (req) => {
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 365);
    const weeks = Math.min(Math.max(Number(req.query.weeks) || 12, 1), 52);
    const rows = db
      .prepare(
        `SELECT w.id AS wid, w.started_at, w.ended_at, we.id AS weid, e.primary_muscles, e.secondary_muscles,
                s.weight, s.reps, s.type
         FROM workout w
         JOIN workout_exercise we ON we.workout_id = w.id
         JOIN exercise e ON e.id = we.exercise_id
         JOIN sets s ON s.workout_exercise_id = we.id
         WHERE w.ended_at IS NOT NULL AND s.done = 1`
      )
      .all();
    const allWorkouts = db.prepare('SELECT id, started_at, ended_at FROM workout WHERE ended_at IS NOT NULL').all();

    // Wochen-Buckets
    const now = new Date();
    const buckets = new Map();
    const cur = new Date(weekStart(now) + 'T00:00:00');
    for (let i = weeks - 1; i >= 0; i--) {
      const d = new Date(cur);
      d.setDate(d.getDate() - i * 7);
      const key = weekStart(d);
      buckets.set(key, { week: key, workouts: 0, volume: 0, sets: 0 });
    }
    for (const w of allWorkouts) {
      const b = buckets.get(weekStart(w.started_at));
      if (b) b.workouts += 1;
    }
    const cutoff = Date.now() - days * 86400000;
    const perExercise = new Map(); // wid:weid -> {primary, secondary, sets}
    for (const r of rows) {
      const b = buckets.get(weekStart(r.started_at));
      if (r.type !== 'warmup') {
        if (b) {
          b.sets += 1;
          b.volume += (r.weight || 0) * (r.reps || 0);
        }
        if (new Date(r.started_at).getTime() >= cutoff) {
          let p = perExercise.get(r.weid);
          if (!p) {
            p = { primary: parseJson(r.primary_muscles), secondary: parseJson(r.secondary_muscles), sets: 0 };
            perExercise.set(r.weid, p);
          }
          p.sets += 1;
        }
      }
    }
    const periodWorkouts = allWorkouts.filter((w) => new Date(w.started_at).getTime() >= cutoff).length;
    return {
      weeks: [...buckets.values()].map((b) => ({ ...b, volume: Math.round(b.volume) })),
      muscleSets: muscleSets([...perExercise.values()]),
      periodDays: days,
      periodWorkouts,
      totalWorkouts: allWorkouts.length,
    };
  });

  // ---------- Export / Import ----------
  const TABLES = ['exercise', 'workout', 'workout_exercise', 'sets', 'routine'];

  app.get('/api/export', async (req, reply) => {
    const data = { version: 1, exported_at: new Date().toISOString() };
    for (const t of TABLES) data[t] = db.prepare(`SELECT * FROM ${t}`).all();
    reply.header('Content-Disposition', `attachment; filename="gym-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    return data;
  });

  app.post('/api/import', async (req, reply) => {
    const d = req.body;
    if (!d || d.version !== 1 || !TABLES.every((t) => Array.isArray(d[t]))) {
      return reply.code(400).send({ error: 'Ungültige Backup-Datei' });
    }
    tx(db, () => {
      for (const t of [...TABLES].reverse()) db.exec(`DELETE FROM ${t}`);
      for (const t of TABLES) {
        for (const row of d[t]) {
          const cols = Object.keys(row);
          db.prepare(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(
            ...cols.map((c) => row[c] ?? null)
          );
        }
      }
    });
    return { ok: true };
  });

  app.get('/api/health', async () => ({ ok: true }));

  // ---------- Frontend ----------
  if (staticDir && fs.existsSync(staticDir)) {
    app.register(fastifyStatic, { root: staticDir });
    app.setNotFoundHandler((req, reply) => {
      if (req.raw.url.startsWith('/api/')) return reply.code(404).send({ error: 'Nicht gefunden' });
      return reply.sendFile('index.html');
    });
  }

  return app;
}
