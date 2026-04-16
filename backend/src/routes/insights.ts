import { Router, Request, Response } from 'express';
import {
  detectSubscriptions,
  detectSpendingAnomalies,
  flagNewMerchants,
  forecastMonthEnd,
  generateMonthlyDigest,
  generateSavingsRecommendations,
} from '../insights';
import { appendEvent, TRANSACTION_EVENT_TYPES } from '../eventLog';

const router = Router();

router.get('/subscriptions', async (req: Request, res: Response) => {
  try {
    const subs = await detectSubscriptions(req.userId);

    // Surface detected subscriptions as Flagged events so the audit log
    // shows "we noticed this is a recurring charge". Only log the first
    // detection — repeat detections would spam the log.
    for (const sub of subs) {
      appendEvent({
        type: TRANSACTION_EVENT_TYPES.FLAGGED,
        streamId: `subscription:${sub.merchant}`,
        payload: {
          userId: req.userId,
          reason: 'subscription_detected',
          details: {
            merchant: sub.merchant,
            averageAmount: sub.averageAmount,
            intervalDays: sub.intervalDays,
          },
        },
      });
    }

    res.json({ subscriptions: subs });
  } catch (error) {
    console.error('Error detecting subscriptions:', error);
    res.status(500).json({ error: 'Failed to detect subscriptions' });
  }
});

router.get('/anomalies', async (req: Request, res: Response) => {
  try {
    const anomalies = await detectSpendingAnomalies(req.userId);
    res.json({ anomalies });
  } catch (error) {
    console.error('Error detecting anomalies:', error);
    res.status(500).json({ error: 'Failed to detect anomalies' });
  }
});

router.get('/new-merchants', async (req: Request, res: Response) => {
  try {
    const flags = await flagNewMerchants(req.userId);
    res.json({ flags });
  } catch (error) {
    console.error('Error flagging new merchants:', error);
    res.status(500).json({ error: 'Failed to flag new merchants' });
  }
});

router.get('/forecast', async (req: Request, res: Response) => {
  try {
    const forecast = await forecastMonthEnd(req.userId);
    res.json(forecast);
  } catch (error) {
    console.error('Error generating forecast:', error);
    res.status(500).json({ error: 'Failed to generate forecast' });
  }
});

/**
 * GET /api/insights/digest?month=YYYY-MM
 * Defaults to the current month if no month is provided.
 */
router.get('/digest', async (req: Request, res: Response) => {
  try {
    const monthParam = req.query.month as string | undefined;
    let year: number;
    let month: number; // 0-indexed
    if (monthParam) {
      const match = monthParam.match(/^(\d{4})-(\d{2})$/);
      if (!match) {
        return res.status(400).json({ error: 'month must be in YYYY-MM format' });
      }
      year = Number(match[1]);
      month = Number(match[2]) - 1;
    } else {
      const now = new Date();
      year = now.getFullYear();
      month = now.getMonth();
    }

    const digest = await generateMonthlyDigest(req.userId, year, month);
    res.json(digest);
  } catch (error) {
    console.error('Error generating digest:', error);
    res.status(500).json({ error: 'Failed to generate digest' });
  }
});

router.get('/savings', async (req: Request, res: Response) => {
  try {
    const recs = await generateSavingsRecommendations(req.userId);
    res.json({ recommendations: recs });
  } catch (error) {
    console.error('Error generating savings recommendations:', error);
    res.status(500).json({ error: 'Failed to generate savings recommendations' });
  }
});

export default router;
