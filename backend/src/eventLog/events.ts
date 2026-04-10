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
} as const;

export type TransactionEventType =
  (typeof TRANSACTION_EVENT_TYPES)[keyof typeof TRANSACTION_EVENT_TYPES];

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
}

export interface TransactionUncategorizedPayload {
  userId: string;
  previousCategoryId: string | null;
}

export interface TransactionMarkedDuplicatePayload {
  userId: string;
  duplicateOf: string | null;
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
