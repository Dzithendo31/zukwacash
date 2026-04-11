import { Router, Request, Response } from 'express';
import { Transaction } from '../models/Transaction';
import { Account } from '../models/Account';
import { Category } from '../models/Category';
import mongoose from 'mongoose';
import { appendEvent, getEventsForStream, TRANSACTION_EVENT_TYPES } from '../eventLog';
import { learnFromUserCorrection } from '../categorization/learning';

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

    const objectIds = transactionIds.map((id: string) => new mongoose.Types.ObjectId(id));

    // Only emit events for transactions that actually belong to this user.
    const owned = await Transaction.find(
      { _id: { $in: objectIds }, userId: req.userId },
      { _id: 1 }
    );

    // Emit one event per transaction before persisting the bulk update, so
    // the log records the intent even if the subsequent write errors out.
    for (const tx of owned) {
      appendEvent({
        type: TRANSACTION_EVENT_TYPES.MARKED_DUPLICATE,
        streamId: (tx._id as mongoose.Types.ObjectId).toString(),
        payload: {
          userId: req.userId,
          duplicateOf: duplicateOf ?? null,
        },
      });
    }

    const updateData: any = { isDuplicate: true };
    if (duplicateOf) {
      updateData.duplicateOf = new mongoose.Types.ObjectId(duplicateOf);
    }

    await Transaction.updateMany(
      {
        _id: { $in: objectIds },
        userId: req.userId,
      },
      { $set: updateData }
    );

    res.json({ success: true, count: owned.length });
  } catch (error) {
    console.error('Error marking duplicates:', error);
    res.status(500).json({ error: 'Failed to mark duplicates' });
  }
});

// PATCH /api/transactions/:id/category - Update transaction category
router.patch('/:id/category', async (req: Request, res: Response) => {
  try {
    const { categoryId } = req.body;

    // Read current state first so we can record previousCategoryId in the event.
    const existing = await Transaction.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!existing) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const previousCategoryId = existing.categoryId
      ? (existing.categoryId as mongoose.Types.ObjectId).toString()
      : null;
    const newCategoryId = categoryId ? new mongoose.Types.ObjectId(categoryId) : null;

    // Emit the event before persisting, so the log captures intent even if
    // the Mongo write fails.
    if (newCategoryId) {
      appendEvent({
        type: TRANSACTION_EVENT_TYPES.CATEGORIZED,
        streamId: (existing._id as mongoose.Types.ObjectId).toString(),
        payload: {
          userId: req.userId,
          categoryId: newCategoryId.toString(),
          previousCategoryId,
          source: 'user',
        },
      });
    } else {
      appendEvent({
        type: TRANSACTION_EVENT_TYPES.UNCATEGORIZED,
        streamId: (existing._id as mongoose.Types.ObjectId).toString(),
        payload: {
          userId: req.userId,
          previousCategoryId,
          source: 'user',
        },
      });
    }

    // Fire-and-forget learning hook: every user correction becomes a rule
    // (or strengthens an existing one). Runs after the response is sent
    // so the user doesn't wait on it.
    if (newCategoryId && previousCategoryId !== newCategoryId.toString()) {
      learnFromUserCorrection({
        userId: req.userId,
        description: existing.description,
        categoryId: newCategoryId.toString(),
      }).catch((err) => console.error('learning hook failed:', err));
    }

    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: { categoryId: newCategoryId } },
      { new: true }
    ).populate('categoryId', 'name color');

    res.json(transaction);
  } catch (error) {
    console.error('Error updating category:', error);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// GET /api/transactions/:id/events - Audit history for a single transaction
router.get('/:id/events', async (req: Request, res: Response) => {
  try {
    // Ownership check: make sure the requester owns the transaction before
    // revealing its event history.
    const tx = await Transaction.findOne(
      { _id: req.params.id, userId: req.userId },
      { _id: 1 }
    );
    if (!tx) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const events = getEventsForStream(req.params.id);
    res.json({ events });
  } catch (error) {
    console.error('Error fetching transaction events:', error);
    res.status(500).json({ error: 'Failed to fetch transaction events' });
  }
});

export default router;
