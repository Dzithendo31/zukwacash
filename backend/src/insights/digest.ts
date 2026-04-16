import { Transaction } from '../models/Transaction';
import mongoose from 'mongoose';
import { getClient, DEFAULT_MODEL, MONTHLY_DIGEST_SYSTEM_PROMPT } from '../ai';

export interface MonthlyDigest {
  month: string; // YYYY-MM
  summary: string; // AI-generated prose
  stats: {
    totalIncome: number;
    totalExpenses: number;
    netCashFlow: number;
    topCategories: Array<{ name: string; amount: number }>;
    monthOverMonthChange: number;
  };
}

async function aggregateMonth(userId: string, year: number, month: number) {
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 1);

  const result = await Transaction.aggregate([
    {
      $match: {
        userId,
        date: { $gte: start, $lt: end },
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

  let income = 0;
  let expenses = 0;
  const byCategory: Array<{ name: string; amount: number }> = [];

  for (const row of result) {
    if (row.total > 0) income += row.total;
    else expenses += Math.abs(row.total);
    const name = row._id ? nameById.get(row._id.toString()) ?? 'Uncategorized' : 'Uncategorized';
    if (row.total < 0) byCategory.push({ name, amount: Math.abs(row.total) });
  }

  byCategory.sort((a, b) => b.amount - a.amount);
  return { income, expenses, byCategory };
}

/**
 * Produce a monthly digest for the given (year, month). Runs two
 * aggregations (current + previous month), then asks Claude to write the
 * prose summary using the SAVINGS system prompt (cached).
 */
export async function generateMonthlyDigest(
  userId: string,
  year: number,
  month: number // 0-indexed (Jan = 0)
): Promise<MonthlyDigest> {
  const current = await aggregateMonth(userId, year, month);
  const previous = await aggregateMonth(
    userId,
    month === 0 ? year - 1 : year,
    month === 0 ? 11 : month - 1
  );

  const monthOverMonthChange =
    previous.expenses > 0 ? (current.expenses - previous.expenses) / previous.expenses : 0;

  const topCategories = current.byCategory.slice(0, 5);

  // Build a compact JSON payload for the LLM so it has real numbers to
  // reference. System prompt is cached; the user content varies per call.
  const payload = {
    currentMonth: {
      income: current.income,
      expenses: current.expenses,
      topCategories,
    },
    previousMonth: {
      income: previous.income,
      expenses: previous.expenses,
      topCategories: previous.byCategory.slice(0, 5),
    },
  };

  const client = getClient();
  const response = await client.messages.create({
    model: DEFAULT_MODEL,
    max_tokens: 600,
    system: [
      {
        type: 'text',
        text: MONTHLY_DIGEST_SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: JSON.stringify(payload) }],
  });

  const textBlock = response.content.find((b) => b.type === 'text') as
    | { type: 'text'; text: string }
    | undefined;

  return {
    month: `${year}-${String(month + 1).padStart(2, '0')}`,
    summary: textBlock?.text ?? '(no summary available)',
    stats: {
      totalIncome: current.income,
      totalExpenses: current.expenses,
      netCashFlow: current.income - current.expenses,
      topCategories,
      monthOverMonthChange,
    },
  };
}
