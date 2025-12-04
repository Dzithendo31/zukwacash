import { generateTransactionHash, detectTransferPairs } from '../services/transactionUtils';
import { ITransaction } from '../models/Transaction';
import mongoose from 'mongoose';

describe('Transaction Utilities', () => {
  describe('generateTransactionHash', () => {
    it('should generate consistent hash for same inputs', () => {
      const accountId = '507f1f77bcf86cd799439011';
      const date = new Date('2024-01-15');
      const description = 'Test Transaction';
      const amount = -100.50;
      
      const hash1 = generateTransactionHash(accountId, date, description, amount);
      const hash2 = generateTransactionHash(accountId, date, description, amount);
      
      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64); // SHA-256 hex
    });
    
    it('should normalize description whitespace', () => {
      const accountId = '507f1f77bcf86cd799439011';
      const date = new Date('2024-01-15');
      const amount = -100.50;
      
      const hash1 = generateTransactionHash(accountId, date, '  Test   Transaction  ', amount);
      const hash2 = generateTransactionHash(accountId, date, 'test transaction', amount);
      
      expect(hash1).toBe(hash2);
    });
    
    it('should generate different hash for different amounts', () => {
      const accountId = '507f1f77bcf86cd799439011';
      const date = new Date('2024-01-15');
      const description = 'Test';
      
      const hash1 = generateTransactionHash(accountId, date, description, -100);
      const hash2 = generateTransactionHash(accountId, date, description, -101);
      
      expect(hash1).not.toBe(hash2);
    });
  });
  
  describe('detectTransferPairs', () => {
    const createMockTransaction = (
      accountId: string,
      amount: number,
      date: Date
    ): ITransaction => ({
      _id: new mongoose.Types.ObjectId(),
      userId: 'test-user',
      accountId: new mongoose.Types.ObjectId(accountId),
      date,
      description: 'Test',
      amount,
      balanceAfter: 1000,
      hash: 'test-hash',
      isDuplicate: false,
      isTransfer: false,
      createdAt: new Date(),
    } as ITransaction);
    
    it('should detect transfer pairs with opposite amounts', () => {
      const date = new Date('2024-01-15');
      const transactions = [
        createMockTransaction('507f1f77bcf86cd799439011', -1000, date),
        createMockTransaction('507f1f77bcf86cd799439012', 1000, date),
      ];
      
      const pairs = detectTransferPairs(transactions);
      
      expect(pairs).toHaveLength(1);
      expect(pairs[0].transaction1.amount).toBe(-1000);
      expect(pairs[0].transaction2.amount).toBe(1000);
    });
    
    it('should not detect pairs in same account', () => {
      const date = new Date('2024-01-15');
      const accountId = '507f1f77bcf86cd799439011';
      const transactions = [
        createMockTransaction(accountId, -1000, date),
        createMockTransaction(accountId, 1000, date),
      ];
      
      const pairs = detectTransferPairs(transactions);
      
      expect(pairs).toHaveLength(0);
    });
    
    it('should detect pairs within 3 day window', () => {
      const transactions = [
        createMockTransaction('507f1f77bcf86cd799439011', -1000, new Date('2024-01-15')),
        createMockTransaction('507f1f77bcf86cd799439012', 1000, new Date('2024-01-17')),
      ];
      
      const pairs = detectTransferPairs(transactions);
      
      expect(pairs).toHaveLength(1);
    });
    
    it('should not detect pairs beyond 3 day window', () => {
      const transactions = [
        createMockTransaction('507f1f77bcf86cd799439011', -1000, new Date('2024-01-15')),
        createMockTransaction('507f1f77bcf86cd799439012', 1000, new Date('2024-01-19')),
      ];
      
      const pairs = detectTransferPairs(transactions);
      
      expect(pairs).toHaveLength(0);
    });
  });
});
