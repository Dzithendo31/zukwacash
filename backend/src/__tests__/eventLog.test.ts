import path from 'path';
import fs from 'fs';
import os from 'os';
import {
  appendEvent,
  getEventsForStream,
  getAllEvents,
  countEvents,
  getDb,
  resetDbForTests,
} from '../eventLog';

// Each test gets an isolated SQLite file inside the OS temp dir. The eventLog
// module reads EVENT_LOG_PATH lazily (inside getDb()), so setting it in
// beforeEach + calling resetDbForTests() forces a fresh db on every run.
let testDbPath: string;

function cleanupDbFiles(p: string): void {
  [p, p + '-wal', p + '-shm'].forEach((candidate) => {
    try {
      if (fs.existsSync(candidate)) fs.unlinkSync(candidate);
    } catch {
      // Ignore — Windows sometimes holds the WAL file briefly.
    }
  });
}

beforeEach(() => {
  testDbPath = path.join(
    os.tmpdir(),
    `zukwacash-event-log-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`
  );
  process.env.EVENT_LOG_PATH = testDbPath;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  cleanupDbFiles(testDbPath);
});

describe('eventLog.appendEvent', () => {
  it('appends a first event with null prevHash and a 64-char sha256 hash', () => {
    const e = appendEvent({
      type: 'TransactionImported',
      streamId: 'tx-1',
      payload: { amount: 10 },
    });

    expect(e.seq).toBe(1);
    expect(e.prevHash).toBeNull();
    expect(e.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(e.eventId).toMatch(/^[0-9a-f-]{36}$/);
    expect(e.type).toBe('TransactionImported');
    expect(e.streamId).toBe('tx-1');
    expect(e.payload).toEqual({ amount: 10 });
  });

  it('chains subsequent events via prevHash', () => {
    const e1 = appendEvent({ type: 'A', streamId: 'tx-1', payload: {} });
    const e2 = appendEvent({ type: 'B', streamId: 'tx-1', payload: {} });
    const e3 = appendEvent({ type: 'C', streamId: 'tx-2', payload: {} });

    expect(e2.prevHash).toBe(e1.hash);
    expect(e3.prevHash).toBe(e2.hash);
    expect(new Set([e1.hash, e2.hash, e3.hash]).size).toBe(3);
  });
});

describe('eventLog.query', () => {
  it('getEventsForStream returns only that stream, in chronological order', () => {
    appendEvent({ type: 'A', streamId: 's1', payload: { n: 1 } });
    appendEvent({ type: 'B', streamId: 's2', payload: { n: 2 } });
    appendEvent({ type: 'C', streamId: 's1', payload: { n: 3 } });

    const s1 = getEventsForStream('s1');
    expect(s1).toHaveLength(2);
    expect(s1.map((e) => e.type)).toEqual(['A', 'C']);
    expect(s1[0].payload).toEqual({ n: 1 });
    expect(s1[1].payload).toEqual({ n: 3 });
  });

  it('getAllEvents returns newest first and honors limit/offset', () => {
    appendEvent({ type: 'A', streamId: 's', payload: {} });
    appendEvent({ type: 'B', streamId: 's', payload: {} });
    appendEvent({ type: 'C', streamId: 's', payload: {} });

    const all = getAllEvents();
    expect(all.map((e) => e.type)).toEqual(['C', 'B', 'A']);

    const page = getAllEvents({ limit: 1, offset: 1 });
    expect(page).toHaveLength(1);
    expect(page[0].type).toBe('B');
  });

  it('countEvents tracks the total', () => {
    expect(countEvents()).toBe(0);
    appendEvent({ type: 'A', streamId: 's', payload: {} });
    appendEvent({ type: 'A', streamId: 's', payload: {} });
    expect(countEvents()).toBe(2);
  });
});

describe('eventLog immutability', () => {
  it('rejects UPDATE on the events table', () => {
    appendEvent({ type: 'X', streamId: 'tx', payload: {} });
    const db = getDb();
    expect(() =>
      db.prepare("UPDATE events SET type = 'Tampered' WHERE seq = 1").run()
    ).toThrow(/append-only/);
  });

  it('rejects DELETE on the events table', () => {
    appendEvent({ type: 'X', streamId: 'tx', payload: {} });
    const db = getDb();
    expect(() =>
      db.prepare('DELETE FROM events WHERE seq = 1').run()
    ).toThrow(/append-only/);
  });
});
