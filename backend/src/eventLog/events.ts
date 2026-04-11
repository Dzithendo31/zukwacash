/**
 * Event type catalog for the transaction event log.
 *
 * This log is append-only and serves as an audit trail alongside the Mongo
 * read model. It is NOT used to rebuild state via replay — Mongo remains the
 * source of truth for queries. If the two ever drift, the log wins because
 * it is immutable.
 */

export const TRANSACTION_EVENT_TYPES = {
  IMPORTED: 'TransactionImported',
  CATEGORIZED: 'TransactionCategorized',
  UNCATEGORIZED: 'TransactionUncategorized',
  MARKED_DUPLICATE: 'TransactionMarkedDuplicate',
  AI_SUGGESTED: 'TransactionAiSuggested',
  FLAGGED: 'TransactionFlagged',
} as const;

export type TransactionEventType =
  (typeof TRANSACTION_EVENT_TYPES)[keyof typeof TRANSACTION_EVENT_TYPES];

/**
 * Who or what triggered a state change. Attached to categorization events
 * so the audit trail can distinguish user edits from automated actions.
 */
export type EventSource = 'user' | 'rule' | 'ai';

interface EncryptedField {
  iv: string;
  content: string;
  tag: string;
}

export interface TransactionImportedPayload {
  userId: string;
  accountId: string;
  date: string; // ISO-8601
  descriptionEncrypted: EncryptedField;
  amount: number;
  balanceAfter: number;
  hash: string;
}

export interface TransactionCategorizedPayload {
  userId: string;
  categoryId: string;
  previousCategoryId: string | null;
  source: EventSource;
  // present when source === 'rule'
  ruleId?: string;
  // present when source === 'ai'
  aiConfidence?: number;
  aiReasoning?: string;
}

export interface TransactionUncategorizedPayload {
  userId: string;
  previousCategoryId: string | null;
  source: EventSource;
}

export interface TransactionMarkedDuplicatePayload {
  userId: string;
  duplicateOf: string | null;
}

export interface TransactionAiSuggestedPayload {
  userId: string;
  categoryId: string;
  confidence: number;
  reasoning: string;
  applied: boolean;
}

export interface TransactionFlaggedPayload {
  userId: string;
  reason: 'anomaly' | 'new_merchant' | 'subscription_detected' | 'duplicate_charge';
  details: Record<string, unknown>;
}

/**
 * A persisted event as stored in (and returned from) the event log.
 */
export interface PersistedEvent {
  seq: number;
  eventId: string;
  streamId: string;
  type: string;
  payload: Record<string, unknown>;
  occurredAt: string;
  prevHash: string | null;
  hash: string;
}
