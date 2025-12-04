import mongoose, { Document, Schema } from 'mongoose';

export interface ICategory extends Document {
  userId: string;
  name: string;
  color: string;
  createdAt: Date;
}

const CategorySchema = new Schema<ICategory>({
  userId: { type: String, required: true, default: 'default-user' },
  name: { type: String, required: true },
  color: { type: String, default: '#3b82f6' },
  createdAt: { type: Date, default: Date.now },
});

// Indexes
CategorySchema.index({ userId: 1, name: 1 }, { unique: true });

export const Category = mongoose.model<ICategory>('Category', CategorySchema);
