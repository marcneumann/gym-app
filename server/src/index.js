import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { buildApp } from './app.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || path.resolve(here, '../../data');
const staticDir = process.env.STATIC_DIR || path.resolve(here, '../../web/dist');
const port = Number(process.env.PORT) || 3000;

const db = openDb(path.join(dataDir, 'gym.db'));
const app = buildApp(db, { staticDir });

app.listen({ port, host: '0.0.0.0' }).then(() => {
  console.log(`Gym-App läuft auf Port ${port} (Daten: ${dataDir})`);
});
