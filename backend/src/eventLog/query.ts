import { getDb } from './db';
import { PersistedEvent } from './events';

interface EventRow {
  seq: number;
  event_id: string;
  stream_id: string;
  type: string;
  payload: string;
  occurred_at: string;
  prev_hash: string | null;
  hash: string;
}

function rowToEvent(row: EventRow): PersistedEvent {
  return {
    seq: row.seq,
    eventId: row.event_id,
    streamId: row.stream_id,
    type: row.type,
    payload: JSON.parse(row.payload),
    occurredAt: row.occurred_at,
    prevHash: row.prev_hash,
    hash: row.hash,
  };
}

/**
 * Return all events for a given stream in chronological order.
 */
export function getEventsForStream(streamId: string): PersistedEvent[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT * FROM events WHERE stream_id = ? ORDER BY seq ASC'
    )
    .all(streamId) as EventRow[];
  return rows.map(rowToEvent);
}

/**
 * Return a page of the global event feed, newest first.
 */
export function getAllEvents(options: { limit?: number; offset?: number } = {}): PersistedEvent[] {
  const limit = options.limit ?? 100;
  const offset = options.offset ?? 0;
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM events ORDER BY seq DESC LIMIT ? OFFSET ?')
    .all(limit, offset) as EventRow[];
  return rows.map(rowToEvent);
}

/**
 * Count total events in the log.
 */
export function countEvents(): number {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) as n FROM events').get() as { n: number };
  return row.n;
}
