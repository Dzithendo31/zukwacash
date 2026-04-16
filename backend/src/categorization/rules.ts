import { CategorizationRule, ICategorizationRule } from '../models/CategorizationRule';

/**
 * Lowercase, trim, and collapse whitespace. Same normalization as the
 * existing transaction hash so rule lookups are stable across different
 * casings of the same description.
 */
export function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Extract candidate keywords from a description. We use n-grams of 1-3
 * words so rules like "pick n pay" and "spotify" both work. Very short
 * tokens (<=2 chars) are dropped to avoid matching noise.
 */
export function extractKeywords(description: string): string[] {
  const words = normalize(description)
    .split(' ')
    .filter((w) => w.length > 2);
  const ngrams = new Set<string>();
  for (let n = 1; n <= 3 && n <= words.length; n++) {
    for (let i = 0; i <= words.length - n; i++) {
      ngrams.add(words.slice(i, i + n).join(' '));
    }
  }
  return Array.from(ngrams);
}

export interface RuleMatch {
  rule: ICategorizationRule;
  confidence: number;
  keyword: string;
}

/**
 * Find the best rule match for a transaction description. Scans all of
 * the user's rules, picks the one with the highest weight whose keyword
 * appears in the description. Confidence scales with rule weight — a
 * well-reinforced rule (weight 5+) is near-certain.
 */
export async function findBestRuleMatch(
  userId: string,
  description: string
): Promise<RuleMatch | null> {
  const rules = await CategorizationRule.find({ userId }).sort({ weight: -1 });
  return matchDescriptionAgainstRules(rules, description);
}

/**
 * Batch-friendly variant: match a description against a pre-loaded rule
 * set. Callers that categorize many transactions in a row (CSV import,
 * categorize-all) should fetch the user's rules once and pass them in
 * here to avoid N round-trips to Mongo.
 *
 * Rules should already be sorted by weight desc — the first keyword hit
 * wins, and higher-weight rules produce higher confidence.
 */
export function matchDescriptionAgainstRules(
  rules: ICategorizationRule[],
  description: string
): RuleMatch | null {
  const normalized = normalize(description);
  for (const rule of rules) {
    if (normalized.includes(rule.keyword)) {
      // Confidence curve: weight 1 → 0.70, weight 3 → 0.90, weight 5+ → 0.97
      const confidence = Math.min(0.97, 0.65 + rule.weight * 0.07);
      return { rule, confidence, keyword: rule.keyword };
    }
  }
  return null;
}

/**
 * Reinforce an existing rule (upsert-and-increment). Called by the
 * learning loop whenever a user manually assigns a category.
 */
export async function reinforceRule(args: {
  userId: string;
  keyword: string;
  categoryId: string;
}): Promise<void> {
  await CategorizationRule.findOneAndUpdate(
    { userId: args.userId, keyword: args.keyword, categoryId: args.categoryId },
    {
      $inc: { weight: 1 },
      $setOnInsert: { source: 'user' },
    },
    { upsert: true, new: true }
  );
}

/**
 * Decrement a rule's weight (user corrected a rule-assigned category).
 * If weight falls to zero, delete the rule — it has been falsified.
 */
export async function weakenRule(ruleId: string): Promise<void> {
  const rule = await CategorizationRule.findById(ruleId);
  if (!rule) return;
  rule.weight -= 1;
  if (rule.weight <= 0) {
    await rule.deleteOne();
  } else {
    await rule.save();
  }
}
