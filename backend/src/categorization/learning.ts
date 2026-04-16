import { extractKeywords, normalize, reinforceRule } from './rules';

/**
 * Called from the transactions category PATCH route after a user manually
 * assigns a category. For each candidate keyword in the description, we
 * reinforce a (keyword → category) rule. Next time a similar description
 * comes in, the rule engine will match without hitting the LLM.
 *
 * We limit to the 5 highest-signal keywords (longest tokens first) to
 * avoid creating noise rules from filler words.
 */
export async function learnFromUserCorrection(args: {
  userId: string;
  description: string;
  categoryId: string;
}): Promise<void> {
  const keywords = extractKeywords(args.description)
    .sort((a, b) => b.length - a.length)
    .slice(0, 5);

  await Promise.all(
    keywords.map((keyword) =>
      reinforceRule({
        userId: args.userId,
        keyword,
        categoryId: args.categoryId,
      })
    )
  );
}

/**
 * Helper for tests and batch tools: normalise a description and return the
 * keywords the learning loop would use.
 */
export function previewLearningKeywords(description: string): string[] {
  return extractKeywords(normalize(description))
    .sort((a, b) => b.length - a.length)
    .slice(0, 5);
}
