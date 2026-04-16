import mongoose, { Document, Schema } from 'mongoose';

/**
 * A learned or user-authored rule for auto-categorizing transactions.
 *
 * Rules are keyword matches against the normalized description. The rule
 * with the highest weight that matches wins. Every time a user corrects
 * a categorization, we either create a new rule or bump the weight of an
 * existing one; if a user overrides a rule-assigned category, the rule's
 * weight is decremented (and the rule is deleted once weight hits zero).
 */
export interface ICategorizationRule extends Document {
  userId: string;
  keyword: string;        // lowercased, whitespace-collapsed
  categoryId: mongoose.Types.ObjectId;
  weight: number;         // positive integer — higher = stronger preference
  matchCount: number;     // how many times this rule has actually matched
  createdAt: Date;
  updatedAt: Date;
  source: 'user' | 'ai';  // user corrections vs. rules distilled from AI output
}

const CategorizationRuleSchema = new Schema<ICategorizationRule>(
  {
    userId: { type: String, required: true, default: 'default-user' },
    keyword: { type: String, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    weight: { type: Number, required: true, default: 1 },
    matchCount: { type: Number, required: true, default: 0 },
    source: { type: String, enum: ['user', 'ai'], required: true, default: 'user' },
  },
  { timestamps: true }
);

// A user can only have one rule per (keyword, categoryId) pair — the
// learning code uses this to upsert-and-increment.
CategorizationRuleSchema.index({ userId: 1, keyword: 1, categoryId: 1 }, { unique: true });
CategorizationRuleSchema.index({ userId: 1, keyword: 1 });

export const CategorizationRule = mongoose.model<ICategorizationRule>(
  'CategorizationRule',
  CategorizationRuleSchema
);
