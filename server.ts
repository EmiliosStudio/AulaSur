import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { INITIAL_MOODLE_DATABASE } from './src/data/seedData';
import { mergeDatabases, sanitizeDatabasePayload } from './src/utils/moodleLogic';
import type { MoodleDatabase } from './src/types/moodle';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.resolve(__dirname, 'moodle-centros-data.json');
const PORT = 3000;

function readDataFile(): MoodleDatabase {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = sanitizeDatabasePayload(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch (err) {
    console.warn('No se pudo leer moodle-centros-data.json, usando datos iniciales:', err);
  }
  const seed = structuredClone(INITIAL_MOODLE_DATABASE);
  writeDataFile(seed);
  return seed;
}

function writeDataFile(db: MoodleDatabase): void {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error guardando moodle-centros-data.json:', err);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  let currentDb: MoodleDatabase = readDataFile();
  const sseClients = new Set<express.Response>();

  const broadcastState = (db: MoodleDatabase, originClientId?: string) => {
    const payload = JSON.stringify({ db, originClientId: originClientId || 'server' });
    for (const res of sseClients) {
      res.write(`event: sync\ndata: ${payload}\n\n`);
    }
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'express-sse', updatedAt: currentDb.updatedAt });
  });

  app.get('/api/state', (_req, res) => {
    res.json(currentDb);
  });

  app.post('/api/state', (req, res) => {
    const body = req.body as { db?: unknown; clientId?: string; replace?: boolean };
    const sanitized = sanitizeDatabasePayload(body?.db ?? body);
    if (!sanitized) {
      res.status(400).json({ error: 'Formato JSON de base de datos inválido.' });
      return;
    }
    currentDb = body?.replace ? sanitized : mergeDatabases(currentDb, sanitized);
    writeDataFile(currentDb);
    broadcastState(currentDb, body?.clientId);
    res.json(currentDb);
  });

  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: sync\ndata: ${JSON.stringify({ db: currentDb, originClientId: 'init' })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AulaSur Moodle Centros Málaga ejecutándose en http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error iniciando el servidor:', err);
  process.exit(1);
});
