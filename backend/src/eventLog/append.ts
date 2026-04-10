import crypto from 'crypto';
import { getDb } from './db';
import { PersistedEvent } from './events';

export interface AppendEventInput {
  type: string;
  streamId: string;
  payload: Record<string, unknown>;
}

/**
 * Compute this event's hash as:
 *   sha256(prevHash || '|' || eventId || '|' || type || '|' || streamId || '|' || payloadJson || '|' || occurredAt)
 *
 * Using '' for the very first event's prevHash. This chains each event to its
 * predecessor so any tampering (if someone bypassed the triggers by editing
 * the SQLite file directly) breaks verification downstream.
 */
function computeHash(args: {
  prevHash: string | null;
  eventId: string;
  type: string;
  streamId: string;
  payloadJson: string;
  occurredAt: string;
}): string {
  const input = [
    args.prevHash ?? '',
    args.eventId,
    args.type,
    args.streamId,
    args.payloadJson,
    args.occurredAt,
  ].join('|');
  return crypto.createHash('sha256').update(input).digest('hex');
}

/**
 * Append an event to the log. Runs inside a transaction so that the prev_hash
 * lookup and the insert are atomic — two concurrent appends can't both see the
 * same tail.
 */
export function appendEvent(input: AppendEventInput): PersistedEvent {
  const db = getDb();
  const eventId = crypto.randomUUID();
  const occurredAt = new Date().toISOString();
  const payloadJson = JSON.stringify(input.payload);

  const selectTail = db.prepare(
    'SELECT hash FROM events ORDER BY seq DESC LIMIT 1'
  );
  const insert = db.prepare(
    `INSERT INTO events (event_id, stream_id, type, payload, occurred_at, prev_hash, hash)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  const runTx = db.transaction((): PersistedEvent => {
    const tail = selectTail.get() as { hash: string } | undefined;
    const prevHash = tail?.hash ?? null;
    const hash = computeHash({
      prevHash,
      eventId,
      type: input.type,
      streamId: input.streamId,
      payloadJson,
      occurredAt,
    });

    const info = insert.run(
      eventId,
      input.streamId,
      input.type,
      payloadJson,
      occurredAt,
      prevHash,
      hash
    );

    return {
      seq: Number(info.lastInsertRowid),
      eventId,
      streamId: input.streamId,
      type: input.type,
      payload: input.payload,
      occurredAt,
      prevHash,
      hash,
    };
  });

  return runTx();
}
