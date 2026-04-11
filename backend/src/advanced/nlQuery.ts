import mongoose from 'mongoose';
import { Transaction } from '../models/Transaction';
import {
  getClient,
  DEFAULT_MODEL,
  NL_QUERY_SYSTEM_PROMPT,
  parseJsonFromResponse,
} from '../ai';

export interface ParsedQuery {
  intent: 'sum' | 'count' | 'list' | 'average';
  filters: {
    categoryName: string | null;
    accountName: string | null;
    startDate: string | null;
    endDate: string | null;
    minAmount: number | null;
    maxAmount: number | null;
    merchantContains: string | null;
    type: 'expense' | 'income' | 'both';
  };
  groupBy: 'category' | 'month' | 'account' | null;
  explanation: string;
}

export interface NlQueryResult {
  parsed: ParsedQuery;
  answer: {
    kind: 'scalar' | 'list' | 'grouped';
    value?: number;
    rows?: Array<Record<string, unknown>>;
    groups?: Array<{ key: string; value: number }>;
  };
}

/**
 * Parse a natural language question about transactions into a filter spec,
 * then execute it against Mongo. Uses Claude for parsing only — execution
 * stays in-process and can't be prompted into arbitrary queries.
 */
export async function runNaturalLanguageQuery(
  userId: string,
  question: string
): Promise<NlQueryResult> {
  const client = getClient();
  const today = new Date().toISOString().split('T')[0];

  const response = await client.messages.create({
    model: DEFAULT_MODEL,
    max_tokens: 800,
    system: [
      {
        type: 'text',
        text: NL_QUERY_SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [
      {
        role: 'user',
        content: JSON.stringify({ today, question }),
      },
    ],
  });

  const parsed = parseJsonFromResponse<ParsedQuery>(response);

  // Build the Mongo query from the parsed spec
  const query: any = { userId, isDuplicate: false, isTransfer: false };

  if (parsed.filters.startDate || parsed.filters.endDate) {
    query.date = {};
    if (parsed.filters.startDate) query.date.$gte = new Date(parsed.filters.startDate);
    if (parsed.filters.endDate) query.date.$lte = new Date(parsed.filters.endDate);
  }

  if (parsed.filters.type === 'expense') query.amount = { $lt: 0 };
  else if (parsed.filters.type === 'income') query.amount = { $gt: 0 };

  if (parsed.filters.minAmount != null) {
    query.amount = { ...(query.amount ?? {}), $gte: parsed.filters.minAmount };
  }
  if (parsed.filters.maxAmount != null) {
    query.amount = { ...(query.amount ?? {}), $lte: parsed.filters.maxAmount };
  }

  // Resolve category name → id via a lookup
  if (parsed.filters.categoryName) {
    const CategoryModel: any = mongoose.model('Category');
    const cat = await CategoryModel.findOne({
      userId,
      name: { $regex: new RegExp(parsed.filters.categoryName, 'i') },
    });
    if (cat) query.categoryId = cat._id;
  }
  if (parsed.filters.accountName) {
    const AccountModel: any = mongoose.model('Account');
    const acc = await AccountModel.findOne({
      userId,
      name: { $regex: new RegExp(parsed.filters.accountName, 'i') },
    });
    if (acc) query.accountId = acc._id;
  }

  // Execute based on intent
  if (parsed.intent === 'sum' && parsed.groupBy) {
    const pipeline: any[] = [{ $match: query }];
    if (parsed.groupBy === 'category') {
      pipeline.push({
        $group: { _id: '$categoryId', total: { $sum: '$amount' } },
      });
    } else if (parsed.groupBy === 'month') {
      pipeline.push({
        $group: {
          _id: { $dateTrunc: { date: '$date', unit: 'month' } },
          total: { $sum: '$amount' },
        },
      });
    } else if (parsed.groupBy === 'account') {
      pipeline.push({
        $group: { _id: '$accountId', total: { $sum: '$amount' } },
      });
    }
    pipeline.push({ $sort: { total: 1 } });
    const groups = await Transaction.aggregate(pipeline);
    return {
      parsed,
      answer: {
        kind: 'grouped',
        groups: groups.map((g) => ({
          key: g._id ? g._id.toString() : 'none',
          value: g.total,
        })),
      },
    };
  }

  if (parsed.intent === 'sum') {
    const agg = await Transaction.aggregate([
      { $match: query },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    return {
      parsed,
      answer: { kind: 'scalar', value: agg[0]?.total ?? 0 },
    };
  }

  if (parsed.intent === 'count') {
    const count = await Transaction.countDocuments(query);
    return { parsed, answer: { kind: 'scalar', value: count } };
  }

  if (parsed.intent === 'average') {
    const agg = await Transaction.aggregate([
      { $match: query },
      { $group: { _id: null, avg: { $avg: '$amount' } } },
    ]);
    return {
      parsed,
      answer: { kind: 'scalar', value: agg[0]?.avg ?? 0 },
    };
  }

  // list
  const txs = await Transaction.find(query).sort({ date: -1 }).limit(50);
  return {
    parsed,
    answer: {
      kind: 'list',
      rows: txs.map((tx) => ({
        id: (tx._id as any).toString(),
        date: tx.date,
        description: tx.description,
        amount: tx.amount,
      })),
    },
  };
}
