import mongoose, { Document, Schema } from 'mongoose';

export interface IBudget extends Document {
  userId: string;
  categoryId: mongoose.Types.ObjectId;
  month: string; // Format: YYYY-MM
  limit: number;
  createdAt: Date;
}

const BudgetSchema = new Schema<IBudget>({
  userId: { type: String, required: true, default: 'default-user' },
  categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  month: { type: String, required: true },
  limit: { type: Number, required: true, min: 0 },
  createdAt: { type: Date, default: Date.now },
});

// Indexes
BudgetSchema.index({ userId: 1, categoryId: 1, month: 1 }, { unique: true });
BudgetSchema.index({ userId: 1, month: 1 });

export const Budget = mongoose.model<IBudget>('Budget', BudgetSchema);
