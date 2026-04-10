import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

let _db: Database.Database | null = null;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS events (
    seq         INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id    TEXT NOT NULL UNIQUE,
    stream_id   TEXT NOT NULL,
    type        TEXT NOT NULL,
    payload     TEXT NOT NULL,
    occurred_at TEXT NOT NULL,
    prev_hash   TEXT,
    hash        TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_events_stream ON events(stream_id);
  CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);
  CREATE INDEX IF NOT EXISTS idx_events_occurred ON events(occurred_at);

  CREATE TRIGGER IF NOT EXISTS events_no_update
  BEFORE UPDATE ON events
  BEGIN
    SELECT RAISE(FAIL, 'events table is append-only: UPDATE forbidden');
  END;

  CREATE TRIGGER IF NOT EXISTS events_no_delete
  BEFORE DELETE ON events
  BEGIN
    SELECT RAISE(FAIL, 'events table is append-only: DELETE forbidden');
  END;
`;

function resolveDbPath(): string {
  if (process.env.EVENT_LOG_PATH) {
    return process.env.EVENT_LOG_PATH;
  }
  return path.resolve(process.cwd(), 'data', 'events.db');
}

function initDb(dbPath: string): Database.Database {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}

export function getDb(): Database.Database {
  if (_db) return _db;
  _db = initDb(resolveDbPath());
  return _db;
}

export function closeDb(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}

/**
 * Reset the cached database handle. Intended for tests that need to point
 * at a fresh EVENT_LOG_PATH between cases.
 */
export function resetDbForTests(): void {
  closeDb();
}
