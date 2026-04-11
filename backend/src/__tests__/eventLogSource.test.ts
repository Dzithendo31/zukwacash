import path from 'path';
import fs from 'fs';
import os from 'os';
import {
  appendEvent,
  getEventsForStream,
  resetDbForTests,
  TRANSACTION_EVENT_TYPES,
} from '../eventLog';

// Smoke test covering the evolved event log: source field is persisted on
// categorization events, and the two new event types round-trip.
let testDbPath: string;

beforeEach(() => {
  testDbPath = path.join(
    os.tmpdir(),
    `zukwacash-event-source-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`
  );
  process.env.EVENT_LOG_PATH = testDbPath;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  [testDbPath, testDbPath + '-wal', testDbPath + '-shm'].forEach((p) => {
    try {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch {
      /* ignore */
    }
  });
});

describe('event log evolution', () => {
  it('persists the source field on Categorized events', () => {
    appendEvent({
      type: TRANSACTION_EVENT_TYPES.CATEGORIZED,
      streamId: 'tx-1',
      payload: {
        userId: 'u1',
        categoryId: 'c1',
        previousCategoryId: null,
        source: 'ai',
        aiConfidence: 0.92,
        aiReasoning: 'Clearly Netflix',
      },
    });

    const events = getEventsForStream('tx-1');
    expect(events).toHaveLength(1);
    expect(events[0].payload).toMatchObject({
      source: 'ai',
      aiConfidence: 0.92,
      aiReasoning: 'Clearly Netflix',
    });
  });

  it('round-trips TransactionAiSuggested and TransactionFlagged events', () => {
    appendEvent({
      type: TRANSACTION_EVENT_TYPES.AI_SUGGESTED,
      streamId: 'tx-2',
      payload: { userId: 'u1', categoryId: 'c2', confidence: 0.75, reasoning: 'likely', applied: false },
    });
    appendEvent({
      type: TRANSACTION_EVENT_TYPES.FLAGGED,
      streamId: 'tx-2',
      payload: { userId: 'u1', reason: 'anomaly', details: { zScore: 3.1 } },
    });

    const events = getEventsForStream('tx-2');
    expect(events.map((e) => e.type)).toEqual([
      'TransactionAiSuggested',
      'TransactionFlagged',
    ]);
    expect((events[1].payload as { details: { zScore: number } }).details.zScore).toBe(3.1);
  });
});
