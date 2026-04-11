import { Transaction } from '../models/Transaction';
import { Account } from '../models/Account';

export interface CashFlowForecast {
  currentNetWorth: number;
  projectedEndOfMonth: number;
  daysRemaining: number;
  averageDailyNet: number;
  confidence: 'low' | 'medium' | 'high';
  assumptions: string[];
}

/**
 * Simple linear projection: take the average daily net cash flow over the
 * last 60 days and project it forward to the end of the current month.
 *
 * This isn't trying to be clever — it's a sanity check on "am I on track
 * this month?" that uses real data instead of vibes.
 */
export async function forecastMonthEnd(userId: string): Promise<CashFlowForecast> {
  const now = new Date();
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  const daysRemaining = Math.max(
    0,
    Math.ceil((endOfMonth.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
  );

  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

  const txs = await Transaction.find({
    userId,
    date: { $gte: sixtyDaysAgo, $lte: now },
    isDuplicate: false,
    isTransfer: false,
  });

  const totalNet = txs.reduce((sum, tx) => sum + tx.amount, 0);
  const averageDailyNet = txs.length > 0 ? totalNet / 60 : 0;

  // Current net worth = sum of latest balance per account
  const accounts = await Account.find({ userId });
  let currentNetWorth = 0;
  for (const acc of accounts) {
    const latest = await Transaction.findOne({ accountId: acc._id, userId }).sort({
      date: -1,
      createdAt: -1,
    });
    const balance = latest?.balanceAfter ?? 0;
    const isDebt = ['credit-card', 'loan'].includes((acc as any).type);
    currentNetWorth += isDebt ? -balance : balance;
  }

  const projectedEndOfMonth = currentNetWorth + averageDailyNet * daysRemaining;

  // Confidence is a function of how much data we have
  const confidence: 'low' | 'medium' | 'high' =
    txs.length < 20 ? 'low' : txs.length < 100 ? 'medium' : 'high';

  return {
    currentNetWorth,
    projectedEndOfMonth,
    daysRemaining,
    averageDailyNet,
    confidence,
    assumptions: [
      `Based on ${txs.length} transactions over the last 60 days`,
      `Assumes current spending rate of R${Math.abs(averageDailyNet).toFixed(0)}/day`,
      'Does not account for one-off expenses or upcoming scheduled payments',
    ],
  };
}
