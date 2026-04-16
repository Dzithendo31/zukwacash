import { Transaction } from '../models/Transaction';
import { normalize } from '../categorization/rules';

export interface DetectedSubscription {
  merchant: string;
  averageAmount: number;
  occurrences: number;
  firstSeen: Date;
  lastSeen: Date;
  intervalDays: number;          // average days between charges
  confidence: number;            // 0..1 — how regular is the pattern
  nextExpectedDate: Date;
}

/**
 * A subscription is a recurring charge of approximately the same amount,
 * from approximately the same merchant, at approximately regular intervals.
 *
 * Heuristic: group transactions by normalized merchant + rounded amount,
 * require >= 3 occurrences, compute the mean interval in days, and flag
 * anything where the interval standard deviation is small relative to the
 * mean (coefficient of variation < 0.35).
 */
export async function detectSubscriptions(
  userId: string,
  options: { minOccurrences?: number; lookbackDays?: number } = {}
): Promise<DetectedSubscription[]> {
  const minOccurrences = options.minOccurrences ?? 3;
  const lookbackDays = options.lookbackDays ?? 365;
  const since = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);

  const txs = await Transaction.find({
    userId,
    date: { $gte: since },
    amount: { $lt: 0 },           // expenses only
    isDuplicate: false,
    isTransfer: false,
  }).sort({ date: 1 });

  // Group by (merchant, amount rounded to nearest R). Using the rounded
  // amount bucket handles small fluctuations like VAT changes or FX.
  const buckets = new Map<string, typeof txs>();
  for (const tx of txs) {
    const merchant = normalize(tx.description).split(' ').slice(0, 3).join(' ');
    const amountBucket = Math.round(Math.abs(tx.amount));
    const key = `${merchant}|${amountBucket}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(tx);
  }

  const detected: DetectedSubscription[] = [];
  for (const [key, group] of buckets) {
    if (group.length < minOccurrences) continue;

    // Compute intervals between consecutive transactions
    const intervals: number[] = [];
    for (let i = 1; i < group.length; i++) {
      const diffMs = group[i].date.getTime() - group[i - 1].date.getTime();
      intervals.push(diffMs / (24 * 60 * 60 * 1000));
    }

    const meanInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    if (meanInterval < 20 || meanInterval > 370) continue; // allow weekly to yearly

    const variance =
      intervals.reduce((a, b) => a + (b - meanInterval) ** 2, 0) / intervals.length;
    const stddev = Math.sqrt(variance);
    const cv = stddev / meanInterval; // coefficient of variation
    if (cv > 0.35) continue;          // too irregular to be a subscription

    const merchant = key.split('|')[0];
    const averageAmount =
      group.reduce((sum, tx) => sum + Math.abs(tx.amount), 0) / group.length;

    detected.push({
      merchant,
      averageAmount,
      occurrences: group.length,
      firstSeen: group[0].date,
      lastSeen: group[group.length - 1].date,
      intervalDays: Math.round(meanInterval),
      confidence: Math.max(0, Math.min(1, 1 - cv * 1.5)),
      nextExpectedDate: new Date(
        group[group.length - 1].date.getTime() + meanInterval * 24 * 60 * 60 * 1000
      ),
    });
  }

  return detected.sort((a, b) => b.averageAmount - a.averageAmount);
}
