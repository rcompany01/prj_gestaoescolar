import fs from 'fs';
import path from 'path';
import { initDatabase } from './connection';
import logger from '../utils/logger';

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

interface Migration {
  name: string;
  sql: string;
}

function loadMigrations(): Migration[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    logger.warn('Migrations directory not found');
    return [];
  }

  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((file) => ({
      name: file.replace('.sql', ''),
      sql: fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8'),
    }));
}

export function runMigrations(): void {
  const db = initDatabase();

  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      executed_at TEXT NOT NULL
    )
  `);

  const getExecuted = db.prepare('SELECT name FROM migrations');
  const executed = new Set((getExecuted.all() as { name: string }[]).map((r) => r.name));

  const insertMigration = db.prepare(
    'INSERT INTO migrations (name, executed_at) VALUES (?, ?)'
  );

  const migrations = loadMigrations();
  let count = 0;

  const runAll = db.transaction(() => {
    for (const migration of migrations) {
      if (!executed.has(migration.name)) {
        logger.info({ migration: migration.name }, 'Running migration');
        db.exec(migration.sql);
        insertMigration.run(migration.name, new Date().toISOString());
        count++;
      }
    }
  });

  runAll();
  logger.info({ count }, 'Migrations complete');
}

if (require.main === module) {
  require('dotenv').config({ path: '.env.local' });
  runMigrations();
  process.exit(0);
}
