import mongoose, { Document, Schema } from 'mongoose';
import { encrypt, decrypt } from '../utils/encryption';

interface EncryptedField {
  iv: string;
  content: string;
  tag: string;
}

export interface ITransaction extends Document {
  userId: string;
  accountId: mongoose.Types.ObjectId;
  date: Date;
  description: string;
  _descriptionEncrypted?: EncryptedField;
  amount: number;
  balanceAfter: number;
  hash: string;
  categoryId?: mongoose.Types.ObjectId;
  isDuplicate: boolean;
  duplicateOf?: mongoose.Types.ObjectId;
  isTransfer: boolean;
  transferGroupId?: string;
  createdAt: Date;
}

const TransactionSchema = new Schema<ITransaction>({
  userId: { type: String, required: true, default: 'default-user' },
  accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
  date: { type: Date, required: true },
  _descriptionEncrypted: {
    iv: String,
    content: String,
    tag: String,
  },
  amount: { type: Number, required: true },
  balanceAfter: { type: Number, required: true },
  hash: { type: String, required: true },
  categoryId: { type: Schema.Types.ObjectId, ref: 'Category' },
  isDuplicate: { type: Boolean, default: false },
  duplicateOf: { type: Schema.Types.ObjectId, ref: 'Transaction' },
  isTransfer: { type: Boolean, default: false },
  transferGroupId: { type: String },
  createdAt: { type: Date, default: Date.now },
});

// Virtual for encrypted description
TransactionSchema.virtual('description')
  .get(function() {
    if (this._descriptionEncrypted?.content) {
      try {
        return decrypt(this._descriptionEncrypted);
      } catch (error) {
        console.error('Decryption error:', error);
        return '';
      }
    }
    return '';
  })
  .set(function(value: string) {
    if (value) {
      this._descriptionEncrypted = encrypt(value);
    }
  });

// Ensure virtuals are included in JSON output
TransactionSchema.set('toJSON', {
  virtuals: true,
  transform: function(_doc, ret) {
    delete ret._descriptionEncrypted;
    delete ret.__v;
    return ret;
  },
});

TransactionSchema.set('toObject', { virtuals: true });

// Indexes
TransactionSchema.index({ userId: 1, date: -1 });
TransactionSchema.index({ userId: 1, accountId: 1 });
TransactionSchema.index({ hash: 1 }, { unique: true });
TransactionSchema.index({ userId: 1, isDuplicate: 1 });
TransactionSchema.index({ userId: 1, isTransfer: 1 });
TransactionSchema.index({ transferGroupId: 1 });

export const Transaction = mongoose.model<ITransaction>('Transaction', TransactionSchema);
