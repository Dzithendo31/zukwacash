import { Transaction } from '../models/Transaction';
import mongoose from 'mongoose';
import {
  getClient,
  DEFAULT_MODEL,
  SAVINGS_RECOMMENDATIONS_SYSTEM_PROMPT,
  parseJsonFromResponse,
} from '../ai';

export interface SavingsRecommendation {
  title: string;
  category: string;
  currentMonthlySpend: number;
  proposedMonthlySpend: number;
  monthlySavings: number;
  rationale: string;
}

async function aggregateLastThreeMonths(userId: string) {
  const now = new Date();
  const startOfPeriod = new Date(now.getFullYear(), now.getMonth() - 3, 1);

  const result = await Transaction.aggregate([
    {
      $match: {
        userId,
        date: { $gte: startOfPeriod },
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
    _id: { $in: result.map((r) => r._id).filter(Boolean) },
  });
  const nameById = new Map<string, string>(
    cats.map((c: any) => [c._id.toString(), c.name])
  );

  const BudgetModel: any = mongoose.model('Budget');
  const budgets = await BudgetModel.find({ userId });
  const budgetByCat = new Map<string, number>();
  for (const b of budgets) {
    if (b.categoryId) budgetByCat.set(b.categoryId.toString(), b.amount);
  }

  const byCategory: Array<{ name: string; monthlySpend: number; budget: number | null }> = [];
  let totalIncome = 0;

  for (const row of result) {
    if (row.total > 0) {
      totalIncome += row.total / 3;
      continue;
    }
    const name = row._id ? nameById.get(row._id.toString()) ?? 'Uncategorized' : 'Uncategorized';
    const budget = row._id ? budgetByCat.get(row._id.toString()) ?? null : null;
    byCategory.push({
      name,
      monthlySpend: Math.abs(row.total) / 3,
      budget,
    });
  }

  byCategory.sort((a, b) => b.monthlySpend - a.monthlySpend);
  return { byCategory, monthlyIncome: totalIncome };
}

/**
 * Produce concrete savings recommendations. Reads 3 months of real data,
 * hands it to Claude with a strict output schema via the system prompt,
 * parses and returns the list.
 */
export async function generateSavingsRecommendations(
  userId: string
): Promise<SavingsRecommendation[]> {
  const agg = await aggregateLastThreeMonths(userId);
  if (agg.byCategory.length === 0) {
    return [];
  }

  const payload = {
    monthlyIncome: agg.monthlyIncome,
    categorySpending: agg.byCategory,
  };

  const client = getClient();
  const response = await client.messages.create({
    model: DEFAULT_MODEL,
    max_tokens: 1500,
    system: [
      {
        type: 'text',
        text: SAVINGS_RECOMMENDATIONS_SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: JSON.stringify(payload) }],
  });

  try {
    return parseJsonFromResponse<SavingsRecommendation[]>(response);
  } catch (err) {
    console.error('Failed to parse savings recommendations:', err);
    return [];
  }
}
