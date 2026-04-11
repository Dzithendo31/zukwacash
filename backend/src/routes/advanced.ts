import { Router, Request, Response } from 'express';
import { runNaturalLanguageQuery, simulateWhatIf } from '../advanced';

const router = Router();

/**
 * POST /api/advanced/nl-query
 * Body: { question: string }
 */
router.post('/nl-query', async (req: Request, res: Response) => {
  try {
    const { question } = req.body as { question?: string };
    if (!question || typeof question !== 'string') {
      return res.status(400).json({ error: 'question is required' });
    }
    const result = await runNaturalLanguageQuery(req.userId, question);
    res.json(result);
  } catch (error) {
    console.error('Error running NL query:', error);
    res.status(500).json({ error: 'Failed to run query' });
  }
});

/**
 * POST /api/advanced/what-if
 * Body: { adjustments: [{ categoryId, reducePercent }] }
 */
router.post('/what-if', async (req: Request, res: Response) => {
  try {
    const adjustments = req.body?.adjustments;
    if (!Array.isArray(adjustments)) {
      return res.status(400).json({ error: 'adjustments array is required' });
    }
    const result = await simulateWhatIf(req.userId, adjustments);
    res.json(result);
  } catch (error) {
    console.error('Error running what-if:', error);
    res.status(500).json({ error: 'Failed to run what-if simulation' });
  }
});

export default router;
