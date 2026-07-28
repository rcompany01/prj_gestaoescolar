import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import logger from '../utils/logger';

let db: Database.Database;

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

export function initDatabase(): Database.Database {
  const dbPath = process.env.DB_PATH ?? './data/school.db';
  const resolvedPath = path.resolve(dbPath);
  const dir = path.dirname(resolvedPath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(resolvedPath, {
    verbose: process.env.NODE_ENV === 'development' ? undefined : undefined,
  });

  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('cache_size = -20000');
  db.pragma('synchronous = NORMAL');
  db.pragma('temp_store = MEMORY');

  logger.info({ path: resolvedPath }, 'Database connected');
  return db;
}

export function closeDatabase(): void {
  if (db && db.open) {
    db.close();
    logger.info('Database connection closed');
  }
}

export default getDatabase;
