import { Transaction } from '../models/Transaction';
import mongoose from 'mongoose';

export interface SpendingAnomaly {
  categoryId: string | null;
  categoryName: string;
  windowStart: Date;
  windowEnd: Date;
  currentSpend: number;
  historicalMean: number;
  historicalStddev: number;
  zScore: number;
  severity: 'mild' | 'moderate' | 'severe';
}

/**
 * Detect anomalous spending in the most recent 7-day window by comparing
 * each category's spend to a rolling baseline from the previous 8 weeks.
 *
 * We use a rolling z-score: (current - mean) / stddev. A z-score above 2
 * is unusual; above 3 is severe. We only flag positive anomalies (more
 * spending than usual) — under-spending doesn't need an alert.
 */
export async function detectSpendingAnomalies(
  userId: string,
  options: { windowDays?: number; baselineWeeks?: number } = {}
): Promise<SpendingAnomaly[]> {
  const windowDays = options.windowDays ?? 7;
  const baselineWeeks = options.baselineWeeks ?? 8;
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
  const baselineStart = new Date(
    windowStart.getTime() - baselineWeeks * 7 * 24 * 60 * 60 * 1000
  );

  // Aggregate spending per (category, week) for the baseline period
  const baselineResult = await Transaction.aggregate([
    {
      $match: {
        userId,
        date: { $gte: baselineStart, $lt: windowStart },
        amount: { $lt: 0 },
        isDuplicate: false,
        isTransfer: false,
      },
    },
    {
      $group: {
        _id: {
          categoryId: '$categoryId',
          week: {
            $dateTrunc: { date: '$date', unit: 'week' },
          },
        },
        weeklySpend: { $sum: { $abs: '$amount' } },
      },
    },
    {
      $group: {
        _id: '$_id.categoryId',
        weeks: { $push: '$weeklySpend' },
      },
    },
  ]);

  // Aggregate spending in the current window
  const currentResult = await Transaction.aggregate([
    {
      $match: {
        userId,
        date: { $gte: windowStart, $lte: now },
        amount: { $lt: 0 },
        isDuplicate: false,
        isTransfer: false,
      },
    },
    {
      $group: {
        _id: '$categoryId',
        currentSpend: { $sum: { $abs: '$amount' } },
      },
    },
  ]);

  // Load category names
  const CategoryModel: any = mongoose.model('Category');
  const categoryIds = Array.from(
    new Set(
      [...baselineResult, ...currentResult]
        .map((r) => r._id)
        .filter((id): id is mongoose.Types.ObjectId => id != null)
    )
  );
  const categories = await CategoryModel.find({ _id: { $in: categoryIds } });
  const nameById = new Map<string, string>(
    categories.map((c: any) => [c._id.toString(), c.name])
  );

  const baselineByCat = new Map<string, number[]>();
  for (const row of baselineResult) {
    const key = row._id ? row._id.toString() : 'uncategorized';
    baselineByCat.set(key, row.weeks as number[]);
  }

  const anomalies: SpendingAnomaly[] = [];
  for (const row of currentResult) {
    const key = row._id ? row._id.toString() : 'uncategorized';
    const weeks = baselineByCat.get(key) ?? [];
    if (weeks.length < 3) continue; // not enough history

    const mean = weeks.reduce((a, b) => a + b, 0) / weeks.length;
    const variance = weeks.reduce((a, b) => a + (b - mean) ** 2, 0) / weeks.length;
    const stddev = Math.sqrt(variance) || 1;
    const zScore = (row.currentSpend - mean) / stddev;

    if (zScore < 2) continue;

    anomalies.push({
      categoryId: row._id ? row._id.toString() : null,
      categoryName: nameById.get(key) ?? 'Uncategorized',
      windowStart,
      windowEnd: now,
      currentSpend: row.currentSpend,
      historicalMean: mean,
      historicalStddev: stddev,
      zScore,
      severity: zScore >= 3 ? 'severe' : zScore >= 2.5 ? 'moderate' : 'mild',
    });
  }

  return anomalies.sort((a, b) => b.zScore - a.zScore);
}
