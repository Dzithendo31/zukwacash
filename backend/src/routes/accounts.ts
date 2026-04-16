import { Router, Request, Response } from 'express';
import multer from 'multer';
import mongoose from 'mongoose';
import { Account } from '../models/Account';
import { Transaction } from '../models/Transaction';
import { CategorizationRule } from '../models/CategorizationRule';
import { parseCSV } from '../services/csvParser';
import { generateTransactionHash } from '../services/transactionUtils';
import { appendEvent, TRANSACTION_EVENT_TYPES } from '../eventLog';
import { matchDescriptionAgainstRules } from '../categorization';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// GET /api/accounts - List all accounts
router.get('/', async (req: Request, res: Response) => {
  try {
    const accounts = await Account.find({ userId: req.userId }).sort({ createdAt: -1 });
    
    // Calculate current balance for each account (from latest transaction)
    const accountsWithBalance = await Promise.all(
      accounts.map(async (account) => {
        const latestTransaction = await Transaction
          .findOne({ accountId: account._id, userId: req.userId })
          .sort({ date: -1, createdAt: -1 });
        
        return {
          ...account.toJSON(),
          currentBalance: latestTransaction?.balanceAfter ?? 0,
        };
      })
    );
    
    res.json(accountsWithBalance);
  } catch (error) {
    console.error('Error fetching accounts:', error);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

// POST /api/accounts - Create new account
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, institution, type, accountNumberMasked } = req.body;
    
    if (!name || !type) {
      return res.status(400).json({ error: 'Name and type are required' });
    }
    
    const account = new Account({
      userId: req.userId,
      name,
      institution,
      type,
      accountNumberMasked: accountNumberMasked || '',
    });
    
    await account.save();
    res.status(201).json(account);
  } catch (error) {
    console.error('Error creating account:', error);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

// POST /api/accounts/:id/import-csv - Import CSV transactions
router.post('/:id/import-csv', upload.single('file'), async (req: Request, res: Response) => {
  try {
    const accountId = req.params.id;
    
    // Verify account exists and belongs to user
    const account = await Account.findOne({ _id: accountId, userId: req.userId });
    if (!account) {
      return res.status(404).json({ error: 'Account not found' });
    }
    
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    // Check file type
    if (!req.file.originalname.toLowerCase().endsWith('.csv')) {
      return res.status(400).json({ error: 'Only CSV files are supported' });
    }
    
    const csvContent = req.file.buffer.toString('utf-8');
    const parseResult = parseCSV(csvContent);

    // Load this user's categorization rules once, sorted by weight desc,
    // and reuse the list for every imported transaction. Saves N-1 round
    // trips compared to calling findBestRuleMatch per tx.
    const rules = await CategorizationRule.find({ userId: req.userId }).sort({ weight: -1 });

    let importedCount = 0;
    let duplicateCount = 0;
    let autoCategorizedCount = 0;
    const importedTransactions: any[] = [];

    for (const parsedTx of parseResult.transactions) {
      const hash = generateTransactionHash(
        accountId,
        parsedTx.date,
        parsedTx.description,
        parsedTx.amount
      );

      // Check if transaction already exists
      const existing = await Transaction.findOne({ hash });
      if (existing) {
        duplicateCount++;
        continue;
      }

      const transaction = new Transaction({
        userId: req.userId,
        accountId: account._id,
        date: parsedTx.date,
        description: parsedTx.description,
        amount: parsedTx.amount,
        balanceAfter: parsedTx.balance,
        hash,
      });

      // Rule-based auto-categorization. Any rule hit applies — rules are
      // user-authored mappings (either manually defined or learned from a
      // prior correction), so we trust them by default. The AI confidence
      // threshold was designed for a probabilistic model, not for
      // deterministic lookups. AI fallback is deliberately not invoked
      // here (Option A: rules only).
      const ruleHit = matchDescriptionAgainstRules(rules, parsedTx.description);
      if (ruleHit) {
        transaction.categoryId = ruleHit.rule.categoryId as mongoose.Types.ObjectId;
      }

      // Append to event log first, then persist to Mongo. If Mongo save fails
      // after this point, the log will have an orphan event that reconciliation
      // can detect — better than a Mongo row without audit history.
      appendEvent({
        type: TRANSACTION_EVENT_TYPES.IMPORTED,
        streamId: (transaction._id as { toString(): string }).toString(),
        payload: {
          userId: req.userId,
          accountId: accountId,
          date: parsedTx.date.toISOString(),
          descriptionEncrypted: transaction._descriptionEncrypted,
          amount: parsedTx.amount,
          balanceAfter: parsedTx.balance,
          hash,
        },
      });

      // Emit the CATEGORIZED event only if a rule actually applied a category.
      if (transaction.categoryId && ruleHit) {
        appendEvent({
          type: TRANSACTION_EVENT_TYPES.CATEGORIZED,
          streamId: (transaction._id as { toString(): string }).toString(),
          payload: {
            userId: req.userId,
            categoryId: transaction.categoryId.toString(),
            previousCategoryId: null,
            source: 'rule',
            ruleId: (ruleHit.rule._id as { toString(): string }).toString(),
          },
        });
        autoCategorizedCount++;
      }

      await transaction.save();
      importedCount++;
      importedTransactions.push(transaction);
    }
    
    // Get last 10 imported for preview
    const preview = importedTransactions.slice(-10).map(tx => tx.toJSON());

    res.json({
      totalRows: parseResult.transactions.length + parseResult.errors.length,
      importedCount,
      duplicateCount,
      autoCategorizedCount,
      errorCount: parseResult.errors.length,
      errors: parseResult.errors,
      preview,
    });
  } catch (error) {
    console.error('Error importing CSV:', error);
    res.status(500).json({ error: 'Failed to import CSV' });
  }
});

export default router;
