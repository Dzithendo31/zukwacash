import mongoose, { Document, Schema } from 'mongoose';
import { encrypt, decrypt } from '../utils/encryption';

export enum AccountType {
  BANK = 'bank',
  CREDIT_CARD = 'credit_card',
  SAVINGS = 'savings',
  INVESTMENT = 'investment',
  LOAN = 'loan',
}

interface EncryptedField {
  iv: string;
  content: string;
  tag: string;
}

export interface IAccount extends Document {
  userId: string;
  name: string;
  institution?: string;
  type: AccountType;
  accountNumberMasked: string;
  _accountNumberMaskedEncrypted?: EncryptedField;
  createdAt: Date;
}

const AccountSchema = new Schema<IAccount>({
  userId: { type: String, required: true, default: 'default-user' },
  name: { type: String, required: true },
  institution: { type: String },
  type: { 
    type: String, 
    enum: Object.values(AccountType), 
    required: true 
  },
  _accountNumberMaskedEncrypted: {
    iv: String,
    content: String,
    tag: String,
  },
  createdAt: { type: Date, default: Date.now },
});

// Virtual for encrypted accountNumberMasked
AccountSchema.virtual('accountNumberMasked')
  .get(function() {
    if (this._accountNumberMaskedEncrypted?.content) {
      try {
        return decrypt(this._accountNumberMaskedEncrypted);
      } catch (error) {
        console.error('Decryption error:', error);
        return '';
      }
    }
    return '';
  })
  .set(function(value: string) {
    if (value) {
      this._accountNumberMaskedEncrypted = encrypt(value);
    }
  });

// Ensure virtuals are included in JSON output
AccountSchema.set('toJSON', {
  virtuals: true,
  transform: function(_doc, ret) {
    delete ret._accountNumberMaskedEncrypted;
    delete ret.__v;
    return ret;
  },
});

AccountSchema.set('toObject', { virtuals: true });

// Indexes
AccountSchema.index({ userId: 1 });
AccountSchema.index({ userId: 1, name: 1 });

export const Account = mongoose.model<IAccount>('Account', AccountSchema);
