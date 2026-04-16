import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Transaction } from '../models/Transaction';
import {
  categorizeTransaction,
  AUTO_APPLY_CONFIDENCE_THRESHOLD,
  normalizeMerchants,
} from '../categorization';
import { appendEvent, TRANSACTION_EVENT_TYPES } from '../eventLog';

const router = Router();

/**
 * POST /api/categorization/suggest/:id
 * Return a single AI suggestion for a transaction without applying it.
 * Always records a TransactionAiSuggested event in the log.
 */
router.post('/suggest/:id', async (req: Request, res: Response) => {
  try {
    const tx = await Transaction.findOne({ _id: req.params.id, userId: req.userId });
    if (!tx) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const result = await categorizeTransaction({
      userId: req.userId,
      description: tx.description,
      amount: tx.amount,
    });

    if (result.categoryId) {
      appendEvent({
        type: TRANSACTION_EVENT_TYPES.AI_SUGGESTED,
        streamId: (tx._id as mongoose.Types.ObjectId).toString(),
        payload: {
          userId: req.userId,
          categoryId: result.categoryId,
          confidence: result.confidence,
          reasoning: result.reasoning,
          applied: false,
        },
      });
    }

    res.json(result);
  } catch (error) {
    console.error('Error generating suggestion:', error);
    res.status(500).json({ error: 'Failed to generate suggestion' });
  }
});

/**
 * POST /api/categorization/categorize-all
 * Walk every uncategorized, non-duplicate, non-transfer transaction for the
 * user, run the rule-then-AI pipeline, and auto-apply suggestions above the
 * confidence threshold. Suggestions below the threshold are logged but not
 * applied — the UI can show them on a review queue.
 *
 * Body: {
 *   limit?: number,        // max txs to process (default 100, cap 500)
 *   rulesOnly?: boolean,   // skip the AI fallback, rules-only (default false)
 * }
 */
router.post('/categorize-all', async (req: Request, res: Response) => {
  try {
    const limit = Math.min(Number(req.body?.limit) || 100, 500);
    const rulesOnly = Boolean(req.body?.rulesOnly);

    const txs = await Transaction.find({
      userId: req.userId,
      categoryId: { $exists: false },
      isDuplicate: false,
      isTransfer: false,
    })
      .sort({ date: -1 })
      .limit(limit);

    let applied = 0;
    let suggestedOnly = 0;
    let skipped = 0;
    const results: Array<{
      id: string;
      description: string;
      source: string;
      confidence: number;
      applied: boolean;
      categoryId: string | null;
    }> = [];

    for (const tx of txs) {
      const result = await categorizeTransaction({
        userId: req.userId,
        description: tx.description,
        amount: tx.amount,
        rulesOnly,
      });

      const id = (tx._id as mongoose.Types.ObjectId).toString();
      // In rulesOnly mode any rule hit applies — rules are user-authored
      // mappings (manual or learned-from-correction), so the AI confidence
      // threshold doesn't really apply to them. For the AI path the
      // threshold still gates whether a probabilistic guess gets saved.
      const shouldApply =
        result.categoryId !== null &&
        (rulesOnly
          ? result.source === 'rule'
          : result.confidence >= AUTO_APPLY_CONFIDENCE_THRESHOLD);

      if (result.categoryId) {
        appendEvent({
          type: TRANSACTION_EVENT_TYPES.AI_SUGGESTED,
          streamId: id,
          payload: {
            userId: req.userId,
            categoryId: result.categoryId,
            confidence: result.confidence,
            reasoning: result.reasoning,
            applied: shouldApply,
          },
        });
      }

      if (shouldApply) {
        appendEvent({
          type: TRANSACTION_EVENT_TYPES.CATEGORIZED,
          streamId: id,
          payload: {
            userId: req.userId,
            categoryId: result.categoryId,
            previousCategoryId: null,
            source: result.source,
            ...(result.ruleId ? { ruleId: result.ruleId } : {}),
            ...(result.source === 'ai'
              ? { aiConfidence: result.confidence, aiReasoning: result.reasoning }
              : {}),
          },
        });

        tx.categoryId = new mongoose.Types.ObjectId(result.categoryId as string);
        await tx.save();
        applied++;
      } else if (result.categoryId) {
        suggestedOnly++;
      } else {
        skipped++;
      }

      results.push({
        id,
        description: tx.description,
        source: result.source,
        confidence: result.confidence,
        applied: shouldApply,
        categoryId: result.categoryId,
      });
    }

    res.json({
      processed: txs.length,
      applied,
      suggestedOnly,
      skipped,
      results,
    });
  } catch (error) {
    console.error('Error in batch categorization:', error);
    res.status(500).json({ error: 'Failed to batch categorize' });
  }
});

/**
 * POST /api/categorization/normalize-merchants
 * Batch normalization of arbitrary description strings. Used to clean up
 * merchant labels for analytics / display.
 *
 * Body: { descriptions: string[] }
 */
router.post('/normalize-merchants', async (req: Request, res: Response) => {
  try {
    const descriptions: unknown = req.body?.descriptions;
    if (!Array.isArray(descriptions) || descriptions.some((d) => typeof d !== 'string')) {
      return res.status(400).json({ error: 'descriptions must be a string array' });
    }

    const normalized = await normalizeMerchants(descriptions as string[]);
    res.json({ merchants: normalized });
  } catch (error) {
    console.error('Error normalizing merchants:', error);
    res.status(500).json({ error: 'Failed to normalize merchants' });
  }
});

export default router;
