import { Transaction } from '../models/Transaction';
import { normalize } from '../categorization/rules';

export interface NewMerchantFlag {
  transactionId: string;
  merchant: string;
  amount: number;
  date: Date;
  description: string;
}

/**
 * Flag first-time merchants. For each transaction in the last `recentDays`,
 * check whether the normalized merchant name appeared in the user's history
 * before that transaction's date. If not, it's a new merchant.
 *
 * Cheap fraud / subscription-creep signal — surfaces one-off weird charges
 * for review.
 */
export async function flagNewMerchants(
  userId: string,
  options: { recentDays?: number } = {}
): Promise<NewMerchantFlag[]> {
  const recentDays = options.recentDays ?? 14;
  const since = new Date(Date.now() - recentDays * 24 * 60 * 60 * 1000);

  const recent = await Transaction.find({
    userId,
    date: { $gte: since },
    amount: { $lt: 0 },
    isDuplicate: false,
    isTransfer: false,
  }).sort({ date: 1 });

  const historical = await Transaction.find({
    userId,
    date: { $lt: since },
    amount: { $lt: 0 },
    isDuplicate: false,
    isTransfer: false,
  });

  const historicalMerchants = new Set<string>();
  for (const tx of historical) {
    historicalMerchants.add(normalize(tx.description).split(' ').slice(0, 3).join(' '));
  }

  const flags: NewMerchantFlag[] = [];
  const seenInRecent = new Set<string>();

  for (const tx of recent) {
    const merchant = normalize(tx.description).split(' ').slice(0, 3).join(' ');
    if (historicalMerchants.has(merchant) || seenInRecent.has(merchant)) continue;
    seenInRecent.add(merchant);
    flags.push({
      transactionId: (tx._id as any).toString(),
      merchant,
      amount: tx.amount,
      date: tx.date,
      description: tx.description,
    });
  }

  return flags;
}
