import { Transaction } from '../models/Transaction';
import mongoose from 'mongoose';

export interface WhatIfAdjustment {
  categoryId: string;
  reducePercent: number; // 0..1 — e.g. 0.5 = cut this category in half
}

export interface WhatIfResult {
  baselineMonthlySpend: number;
  baselineMonthlyIncome: number;
  baselineMonthlyNet: number;
  adjustedMonthlySpend: number;
  adjustedMonthlyNet: number;
  monthlySavings: number;
  annualSavings: number;
  adjustments: Array<{
    categoryId: string;
    categoryName: string;
    currentSpend: number;
    newSpend: number;
    savings: number;
  }>;
}

/**
 * Simulate "what if I cut X% from these categories" — recomputes monthly
 * net cash flow under the hypothetical, based on the last 3 months of real
 * data. No LLM involved — this is deterministic math on the transaction
 * history.
 */
export async function simulateWhatIf(
  userId: string,
  adjustments: WhatIfAdjustment[]
): Promise<WhatIfResult> {
  const now = new Date();
  const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);

  const byCategory = await Transaction.aggregate([
    {
      $match: {
        userId,
        date: { $gte: threeMonthsAgo },
        isDuplicate: false,
        isTransfer: false,
      },
    },
    {
      $group: {
        _id: '$categoryId',
        total: { $sum: '$amount' },
      },
    },
  ]);

  const CategoryModel: any = mongoose.model('Category');
  const cats = await CategoryModel.find({
    _id: { $in: byCategory.map((r) => r._id).filter(Boolean) },
  });
  const nameById = new Map<string, string>(
    cats.map((c: any) => [c._id.toString(), c.name])
  );

  let baselineExpense = 0;
  let baselineIncome = 0;
  const monthlySpendByCat = new Map<string, number>();

  for (const row of byCategory) {
    const monthly = row.total / 3; // 3 months of data → monthly average
    if (monthly > 0) baselineIncome += monthly;
    else {
      baselineExpense += Math.abs(monthly);
      if (row._id) monthlySpendByCat.set(row._id.toString(), Math.abs(monthly));
    }
  }

  // Apply adjustments
  const adjusted: WhatIfResult['adjustments'] = [];
  let totalSavings = 0;
  for (const adj of adjustments) {
    const currentSpend = monthlySpendByCat.get(adj.categoryId) ?? 0;
    const newSpend = currentSpend * (1 - adj.reducePercent);
    const savings = currentSpend - newSpend;
    totalSavings += savings;
    adjusted.push({
      categoryId: adj.categoryId,
      categoryName: nameById.get(adj.categoryId) ?? 'Unknown',
      currentSpend,
      newSpend,
      savings,
    });
  }

  const adjustedMonthlySpend = baselineExpense - totalSavings;
  const baselineMonthlyNet = baselineIncome - baselineExpense;
  const adjustedMonthlyNet = baselineIncome - adjustedMonthlySpend;

  return {
    baselineMonthlySpend: baselineExpense,
    baselineMonthlyIncome: baselineIncome,
    baselineMonthlyNet,
    adjustedMonthlySpend,
    adjustedMonthlyNet,
    monthlySavings: totalSavings,
    annualSavings: totalSavings * 12,
    adjustments: adjusted,
  };
}
