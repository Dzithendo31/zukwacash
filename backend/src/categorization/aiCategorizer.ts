import {
  getClient,
  DEFAULT_MODEL,
  CATEGORIZATION_SYSTEM_PROMPT,
  parseJsonFromResponse,
} from '../ai';
import { Category } from '../models/Category';

export interface AiCategorizationResult {
  categoryId: string | null;
  confidence: number;
  reasoning: string;
}

interface CategoryOption {
  id: string;
  name: string;
  isIncome: boolean;
}

async function loadCategoryOptions(userId: string): Promise<CategoryOption[]> {
  const cats = await Category.find({ userId });
  return cats.map((c: any) => ({
    id: c._id.toString(),
    name: c.name,
    isIncome: Boolean(c.isIncome ?? false),
  }));
}

/**
 * Ask Claude to pick a category for a single transaction. Used as the
 * fallback path when rule matching misses. System prompt is cached so
 * batch calls share the prefix.
 *
 * Returns null categoryId + low confidence if the model is unsure — the
 * caller decides whether to apply the suggestion or leave the transaction
 * uncategorized.
 */
export async function aiCategorizeTransaction(args: {
  userId: string;
  description: string;
  amount: number;
}): Promise<AiCategorizationResult> {
  const categories = await loadCategoryOptions(args.userId);
  if (categories.length === 0) {
    return {
      categoryId: null,
      confidence: 0,
      reasoning: 'No categories defined for user.',
    };
  }

  const client = getClient();
  const userContent = JSON.stringify({
    categories: categories.map((c) => ({ id: c.id, name: c.name, isIncome: c.isIncome })),
    description: args.description,
    amount: args.amount,
  });

  const response = await client.messages.create({
    model: DEFAULT_MODEL,
    max_tokens: 512,
    system: [
      {
        type: 'text',
        text: CATEGORIZATION_SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: userContent }],
  });

  try {
    const parsed = parseJsonFromResponse<AiCategorizationResult>(response);
    // Defensive: confirm the returned categoryId is one of ours
    if (parsed.categoryId && !categories.some((c) => c.id === parsed.categoryId)) {
      return {
        categoryId: null,
        confidence: 0,
        reasoning: `AI returned unknown categoryId ${parsed.categoryId}`,
      };
    }
    return parsed;
  } catch (err) {
    return {
      categoryId: null,
      confidence: 0,
      reasoning: `AI response parse failure: ${(err as Error).message}`,
    };
  }
}
