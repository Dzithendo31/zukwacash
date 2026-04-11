import { findBestRuleMatch } from './rules';
import { aiCategorizeTransaction } from './aiCategorizer';

export type CategorizationSource = 'rule' | 'ai' | 'none';

export interface CategorizationResult {
  categoryId: string | null;
  confidence: number;
  source: CategorizationSource;
  reasoning: string;
  ruleId?: string;
}

/**
 * Top-level categorization dispatch: try rules first (fast, free, local),
 * optionally fall back to Claude for unmatched transactions.
 *
 * Set `rulesOnly: true` to skip the AI fallback entirely — the CSV import
 * flow and the "Categorize" button on the Transactions page both use this
 * mode so the app works with zero API cost and no external dependency.
 *
 * The caller decides whether to apply the result based on the confidence
 * threshold — typically auto-apply above 0.9, leave for review otherwise.
 */
export async function categorizeTransaction(args: {
  userId: string;
  description: string;
  amount: number;
  rulesOnly?: boolean;
}): Promise<CategorizationResult> {
  // 1. Rule match first — free and deterministic
  const ruleHit = await findBestRuleMatch(args.userId, args.description);
  if (ruleHit) {
    return {
      categoryId: ruleHit.rule.categoryId.toString(),
      confidence: ruleHit.confidence,
      source: 'rule',
      reasoning: `Matched rule "${ruleHit.keyword}" (weight ${ruleHit.rule.weight})`,
      ruleId: (ruleHit.rule._id as { toString(): string }).toString(),
    };
  }

  // 2. Rules-only mode short-circuits here. No rule matched, no AI call.
  if (args.rulesOnly) {
    return {
      categoryId: null,
      confidence: 0,
      source: 'none',
      reasoning: 'No matching rule (rulesOnly mode; AI fallback skipped)',
    };
  }

  // 3. Fall through to Claude for unknowns
  try {
    const aiResult = await aiCategorizeTransaction({
      userId: args.userId,
      description: args.description,
      amount: args.amount,
    });
    return {
      categoryId: aiResult.categoryId,
      confidence: aiResult.confidence,
      source: aiResult.categoryId ? 'ai' : 'none',
      reasoning: aiResult.reasoning,
    };
  } catch (err) {
    return {
      categoryId: null,
      confidence: 0,
      source: 'none',
      reasoning: `AI categorization failed: ${(err as Error).message}`,
    };
  }
}

/**
 * Confidence above which a categorization is auto-applied. Below this the
 * suggestion is recorded as an AiSuggested event but the transaction is
 * left uncategorized for the user to review.
 */
export const AUTO_APPLY_CONFIDENCE_THRESHOLD = 0.9;
