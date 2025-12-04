import { Router, Request, Response } from 'express';
import { Transaction } from '../models/Transaction';
import { Account } from '../models/Account';
import { Category } from '../models/Category';
import mongoose from 'mongoose';

const router = Router();

// GET /api/transactions - List transactions with filters
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      accountId,
      categoryId,
      startDate,
      endDate,
      search,
      page = '1',
      pageSize = '50',
      includeDuplicates = 'false',
      includeTransfers = 'true',
    } = req.query;
    
    const query: any = { userId: req.userId };
    
    if (accountId) {
      query.accountId = accountId;
    }
    
    if (categoryId) {
      query.categoryId = categoryId;
    }
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate as string);
      if (endDate) query.date.$lte = new Date(endDate as string);
    }
    
    if (includeDuplicates === 'false') {
      query.isDuplicate = false;
    }
    
    if (includeTransfers === 'false') {
      query.isTransfer = false;
    }
    
    const pageNum = parseInt(page as string);
    const pageSizeNum = parseInt(pageSize as string);
    const skip = (pageNum - 1) * pageSizeNum;
    
    const transactions = await Transaction.find(query)
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(pageSizeNum)
      .populate('accountId', 'name type')
      .populate('categoryId', 'name color');
    
    const total = await Transaction.countDocuments(query);
    
    // Filter by search text if provided (search in decrypted descriptions)
    let filteredTransactions = transactions;
    if (search) {
      const searchLower = (search as string).toLowerCase();
      filteredTransactions = transactions.filter(tx => 
        tx.description.toLowerCase().includes(searchLower)
      );
    }
    
    res.json({
      transactions: filteredTransactions,
      total,
      page: pageNum,
      pageSize: pageSizeNum,
      totalPages: Math.ceil(total / pageSizeNum),
    });
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

// POST /api/transactions/mark-duplicates - Mark transactions as duplicates
router.post('/mark-duplicates', async (req: Request, res: Response) => {
  try {
    const { transactionIds, duplicateOf } = req.body;
    
    if (!Array.isArray(transactionIds) || transactionIds.length === 0) {
      return res.status(400).json({ error: 'transactionIds array is required' });
    }
    
    const updateData: any = { isDuplicate: true };
    if (duplicateOf) {
      updateData.duplicateOf = new mongoose.Types.ObjectId(duplicateOf);
    }
    
    await Transaction.updateMany(
      {
        _id: { $in: transactionIds.map(id => new mongoose.Types.ObjectId(id)) },
        userId: req.userId,
      },
      { $set: updateData }
    );
    
    res.json({ success: true, count: transactionIds.length });
  } catch (error) {
    console.error('Error marking duplicates:', error);
    res.status(500).json({ error: 'Failed to mark duplicates' });
  }
});

// PATCH /api/transactions/:id/category - Update transaction category
router.patch('/:id/category', async (req: Request, res: Response) => {
  try {
    const { categoryId } = req.body;
    
    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: { categoryId: categoryId ? new mongoose.Types.ObjectId(categoryId) : null } },
      { new: true }
    ).populate('categoryId', 'name color');
    
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    
    res.json(transaction);
  } catch (error) {
    console.error('Error updating category:', error);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

export default router;
