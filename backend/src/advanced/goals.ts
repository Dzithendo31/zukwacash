import { Goal, IGoal } from '../models/Goal';
import { Transaction } from '../models/Transaction';

export interface GoalProgress {
  goal: IGoal;
  daysRemaining: number;
  monthsRemaining: number;
  requiredMonthlySavings: number;
  projectedMonthlySavings: number;
  onTrack: boolean;
  gapPerMonth: number;
  recommendation: string;
}

/**
 * Compute goal progress given the user's actual net monthly cash flow
 * over the last 3 months. Compares the savings rate the goal requires
 * against the rate the user is actually hitting.
 */
export async function evaluateGoal(goal: IGoal): Promise<GoalProgress> {
  const now = new Date();
  const daysRemaining = Math.max(
    0,
    Math.ceil((goal.targetDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
  );
  const monthsRemaining = Math.max(0.1, daysRemaining / 30.4);
  const remainingAmount = Math.max(0, goal.targetAmount - goal.currentAmount);
  const requiredMonthlySavings = remainingAmount / monthsRemaining;

  // Estimate projected monthly savings from 3 months of actual transactions
  const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
  const agg = await Transaction.aggregate([
    {
      $match: {
        userId: goal.userId,
        date: { $gte: threeMonthsAgo },
        isDuplicate: false,
        isTransfer: false,
      },
    },
    { $group: { _id: null, net: { $sum: '$amount' } } },
  ]);
  const projectedMonthlySavings = (agg[0]?.net ?? 0) / 3;

  const onTrack = projectedMonthlySavings >= requiredMonthlySavings;
  const gapPerMonth = requiredMonthlySavings - projectedMonthlySavings;

  let recommendation: string;
  if (onTrack) {
    recommendation = `On track — you need R${requiredMonthlySavings.toFixed(0)}/month and you're saving R${projectedMonthlySavings.toFixed(0)}/month.`;
  } else if (gapPerMonth > projectedMonthlySavings * 0.5) {
    recommendation = `Off track — the goal needs R${requiredMonthlySavings.toFixed(0)}/month but you're only at R${projectedMonthlySavings.toFixed(0)}/month. Consider extending the target date or reducing the amount.`;
  } else {
    recommendation = `Slightly off track — you need R${gapPerMonth.toFixed(0)} more per month. Check the savings recommendations page for concrete cuts.`;
  }

  return {
    goal,
    daysRemaining,
    monthsRemaining,
    requiredMonthlySavings,
    projectedMonthlySavings,
    onTrack,
    gapPerMonth,
    recommendation,
  };
}

export async function evaluateAllGoals(userId: string): Promise<GoalProgress[]> {
  const goals = await Goal.find({ userId }).sort({ targetDate: 1 });
  return Promise.all(goals.map((g) => evaluateGoal(g)));
}
