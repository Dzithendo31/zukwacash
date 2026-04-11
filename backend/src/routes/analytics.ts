import { Router, Request, Response } from 'express';
import { Transaction } from '../models/Transaction';
import { Budget } from '../models/Budget';

const router = Router();

// GET /api/analytics/summary - Get analytics summary for a month
router.get('/summary', async (req: Request, res: Response) => {
  try {
    const { month } = req.query; // Format: YYYY-MM
    
    if (!month) {
      return res.status(400).json({ error: 'month parameter is required (format: YYYY-MM)' });
    }
    
    const monthStr = month as string;
    const [year, monthNum] = monthStr.split('-').map(Number);
    const startDate = new Date(year, monthNum - 1, 1);
    const endDate = new Date(year, monthNum, 0, 23, 59, 59, 999);
    
    // @dec(ARCH-001) net worth = Σ signed tx.amount across all accounts, all time,
    // excluding duplicates and transfers. Matches user-facing definition:
    // "total remaining of all incomes across all accounts minus the expenses".
    const netWorthAgg = await Transaction.aggregate([
      {
        $match: {
          userId: req.userId,
          isDuplicate: false,
          isTransfer: false,
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);
    const netWorth = netWorthAgg[0]?.total ?? 0;
    
    // Get transactions for the month (excluding duplicates and transfers)
    const transactions = await Transaction.find({
      userId: req.userId,
      date: { $gte: startDate, $lte: endDate },
      isDuplicate: false,
      isTransfer: false,
    }).populate('categoryId', 'name color');
    
    // Calculate income and expenses
    let totalIncome = 0;
    let totalExpenses = 0;
    const categorySpending: Record<string, { name: string; color: string; total: number; categoryId: string }> = {};
    
    for (const tx of transactions) {
      if (tx.amount > 0) {
        totalIncome += tx.amount;
      } else {
        totalExpenses += Math.abs(tx.amount);
        
        // Track per-category spending
        if (tx.categoryId) {
          const cat = tx.categoryId as any;
          const catId = cat._id.toString();
          if (!categorySpending[catId]) {
            categorySpending[catId] = {
              categoryId: catId,
              name: cat.name,
              color: cat.color,
              total: 0,
            };
          }
          categorySpending[catId].total += Math.abs(tx.amount);
        }
      }
    }
    
    // Get budgets for this month
    const budgets = await Budget.find({ 
      userId: req.userId, 
      month: monthStr 
    }).populate('categoryId', 'name color');
    
    // Calculate budget usage
    const budgetUsage = budgets.map(budget => {
      const cat = budget.categoryId as any;
      const catId = cat._id.toString();
      const spent = categorySpending[catId]?.total || 0;
      const percentage = budget.limit > 0 ? (spent / budget.limit) * 100 : 0;
      const overBudget = spent > budget.limit;
      
      return {
        budgetId: budget._id,
        categoryId: catId,
        categoryName: cat.name,
        categoryColor: cat.color,
        limit: budget.limit,
        spent,
        remaining: budget.limit - spent,
        percentage,
        overBudget,
      };
    });
    
    // Convert category spending to array
    const categoryBreakdown = Object.values(categorySpending);
    
    res.json({
      month: monthStr,
      netWorth,
      totalIncome,
      totalExpenses,
      categoryBreakdown,
      budgetUsage,
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

export default router;
