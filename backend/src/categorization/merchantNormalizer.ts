import { getClient, DEFAULT_MODEL, MERCHANT_NORMALIZATION_SYSTEM_PROMPT, parseJsonFromResponse } from '../ai';

export interface NormalizedMerchant {
  original: string;
  normalized: string;
}

/**
 * Batch-normalize raw bank descriptions via Claude. Used during CSV import
 * (optional post-processing) and by the analytics code when it needs to
 * group "PNP CRWN CRSNG" and "PICK N PAY CROWNS" under the same merchant.
 *
 * The system prompt is cached so batches of different descriptions share
 * the expensive prefix cost.
 */
export async function normalizeMerchants(
  descriptions: string[]
): Promise<NormalizedMerchant[]> {
  if (descriptions.length === 0) return [];

  const client = getClient();
  const userContent = JSON.stringify(descriptions);

  const response = await client.messages.create({
    model: DEFAULT_MODEL,
    max_tokens: 4096,
    system: [
      {
        type: 'text',
        text: MERCHANT_NORMALIZATION_SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: userContent }],
  });

  return parseJsonFromResponse<NormalizedMerchant[]>(response);
}
