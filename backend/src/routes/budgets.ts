import { Router, Request, Response } from 'express';
import { Budget } from '../models/Budget';
import mongoose from 'mongoose';

const router = Router();

// GET /api/budgets - List budgets (optionally filtered by month)
router.get('/', async (req: Request, res: Response) => {
  try {
    const { month } = req.query;
    
    const query: any = { userId: req.userId };
    if (month) {
      query.month = month;
    }
    
    const budgets = await Budget.find(query)
      .populate('categoryId', 'name color')
      .sort({ month: -1 });
    
    res.json(budgets);
  } catch (error) {
    console.error('Error fetching budgets:', error);
    res.status(500).json({ error: 'Failed to fetch budgets' });
  }
});

// POST /api/budgets - Create or update budget
router.post('/', async (req: Request, res: Response) => {
  try {
    const { categoryId, month, limit } = req.body;
    
    if (!categoryId || !month || limit == null) {
      return res.status(400).json({ error: 'categoryId, month, and limit are required' });
    }
    
    // Upsert: update if exists, create if not
    const budget = await Budget.findOneAndUpdate(
      {
        userId: req.userId,
        categoryId: new mongoose.Types.ObjectId(categoryId),
        month,
      },
      {
        $set: { limit },
      },
      {
        new: true,
        upsert: true,
      }
    ).populate('categoryId', 'name color');
    
    res.json(budget);
  } catch (error) {
    console.error('Error creating/updating budget:', error);
    res.status(500).json({ error: 'Failed to create/update budget' });
  }
});

export default router;
