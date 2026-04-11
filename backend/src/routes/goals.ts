import { Router, Request, Response } from 'express';
import { Goal } from '../models/Goal';
import { evaluateAllGoals, evaluateGoal } from '../advanced';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const progress = await evaluateAllGoals(req.userId);
    res.json({ goals: progress });
  } catch (error) {
    console.error('Error listing goals:', error);
    res.status(500).json({ error: 'Failed to list goals' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, targetAmount, currentAmount, targetDate } = req.body as {
      name?: string;
      targetAmount?: number;
      currentAmount?: number;
      targetDate?: string;
    };
    if (!name || typeof targetAmount !== 'number' || !targetDate) {
      return res
        .status(400)
        .json({ error: 'name, targetAmount and targetDate are required' });
    }
    const goal = await Goal.create({
      userId: req.userId,
      name,
      targetAmount,
      currentAmount: currentAmount ?? 0,
      targetDate: new Date(targetDate),
    });
    res.status(201).json(goal);
  } catch (error) {
    console.error('Error creating goal:', error);
    res.status(500).json({ error: 'Failed to create goal' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, userId: req.userId });
    if (!goal) return res.status(404).json({ error: 'Goal not found' });
    const progress = await evaluateGoal(goal);
    res.json(progress);
  } catch (error) {
    console.error('Error fetching goal:', error);
    res.status(500).json({ error: 'Failed to fetch goal' });
  }
});

router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const update: Record<string, unknown> = {};
    if (req.body.name !== undefined) update.name = req.body.name;
    if (req.body.targetAmount !== undefined) update.targetAmount = req.body.targetAmount;
    if (req.body.currentAmount !== undefined) update.currentAmount = req.body.currentAmount;
    if (req.body.targetDate !== undefined) update.targetDate = new Date(req.body.targetDate);

    const goal = await Goal.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: update },
      { new: true }
    );
    if (!goal) return res.status(404).json({ error: 'Goal not found' });
    res.json(goal);
  } catch (error) {
    console.error('Error updating goal:', error);
    res.status(500).json({ error: 'Failed to update goal' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const goal = await Goal.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!goal) return res.status(404).json({ error: 'Goal not found' });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting goal:', error);
    res.status(500).json({ error: 'Failed to delete goal' });
  }
});

export default router;
