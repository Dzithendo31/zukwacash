import crypto from 'crypto';
import { ITransaction } from '../models/Transaction';
import mongoose from 'mongoose';

/**
 * Normalize a description for consistent hashing
 */
function normalizeDescription(description: string): string {
  return description
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Generate a hash for transaction idempotency
 * Hash = sha256(accountId + "|" + ISO_8601_date + "|" + normalized_description + "|" + amount)
 */
export function generateTransactionHash(
  accountId: string,
  date: Date,
  description: string,
  amount: number
): string {
  const normalizedDesc = normalizeDescription(description);
  const isoDate = date.toISOString().split('T')[0]; // YYYY-MM-DD format
  const hashInput = `${accountId}|${isoDate}|${normalizedDesc}|${amount}`;
  
  return crypto.createHash('sha256').update(hashInput).digest('hex');
}

interface TransferPair {
  transaction1: ITransaction;
  transaction2: ITransaction;
}

/**
 * Detect potential transfer pairs within a set of transactions
 * Two transactions form a transfer pair if:
 * - Different accounts
 * - Amounts are equal and opposite
 * - Dates are within 3 days of each other
 */
export function detectTransferPairs(transactions: ITransaction[]): TransferPair[] {
  const pairs: TransferPair[] = [];
  const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
  
  // Sort by date for efficient comparison
  const sorted = [...transactions].sort((a, b) => a.date.getTime() - b.date.getTime());
  
  for (let i = 0; i < sorted.length; i++) {
    const t1 = sorted[i];
    
    // Skip if already marked as transfer
    if (t1.isTransfer) continue;
    
    for (let j = i + 1; j < sorted.length; j++) {
      const t2 = sorted[j];
      
      // Skip if already marked as transfer
      if (t2.isTransfer) continue;
      
      // Check date window (if more than 3 days apart, break inner loop)
      const dateDiff = Math.abs(t2.date.getTime() - t1.date.getTime());
      if (dateDiff > THREE_DAYS_MS) break;
      
      // Check if different accounts
      if (t1.accountId.equals(t2.accountId)) continue;
      
      // Check if amounts are equal and opposite
      if (Math.abs(t1.amount + t2.amount) < 0.01) { // Use small epsilon for float comparison
        pairs.push({ transaction1: t1, transaction2: t2 });
        // Mark as processed to avoid duplicate pairs
        t1.isTransfer = true;
        t2.isTransfer = true;
      }
    }
  }
  
  return pairs;
}

/**
 * Mark transfer pairs in the database
 */
export async function markTransferPairs(
  TransactionModel: mongoose.Model<ITransaction>,
  pairs: TransferPair[]
): Promise<void> {
  for (const pair of pairs) {
    const transferGroupId = new mongoose.Types.ObjectId().toString();
    
    await TransactionModel.updateMany(
      {
        _id: { $in: [pair.transaction1._id, pair.transaction2._id] }
      },
      {
        $set: {
          isTransfer: true,
          transferGroupId: transferGroupId
        }
      }
    );
  }
}
