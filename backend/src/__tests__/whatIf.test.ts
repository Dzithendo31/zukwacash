// Pure-logic test for the what-if simulator math. The actual simulator
// reads from Mongo; here we recreate the core calculation to pin the
// expected behaviour.

interface Adjustment {
  categoryId: string;
  reducePercent: number;
}

function computeWhatIf(args: {
  monthlySpendByCategory: Map<string, number>;
  monthlyIncome: number;
  adjustments: Adjustment[];
}) {
  const baselineExpense = Array.from(args.monthlySpendByCategory.values()).reduce(
    (a, b) => a + b,
    0
  );

  let totalSavings = 0;
  const adjusted: Array<{
    categoryId: string;
    currentSpend: number;
    newSpend: number;
    savings: number;
  }> = [];

  for (const adj of args.adjustments) {
    const currentSpend = args.monthlySpendByCategory.get(adj.categoryId) ?? 0;
    const newSpend = currentSpend * (1 - adj.reducePercent);
    const savings = currentSpend - newSpend;
    totalSavings += savings;
    adjusted.push({ categoryId: adj.categoryId, currentSpend, newSpend, savings });
  }

  const adjustedExpense = baselineExpense - totalSavings;

  return {
    baselineNet: args.monthlyIncome - baselineExpense,
    adjustedNet: args.monthlyIncome - adjustedExpense,
    monthlySavings: totalSavings,
    annualSavings: totalSavings * 12,
    adjusted,
  };
}

describe('what-if simulator', () => {
  it('computes savings for a single category cut', () => {
    const result = computeWhatIf({
      monthlySpendByCategory: new Map([
        ['cat1', 2000],
        ['cat2', 5000],
      ]),
      monthlyIncome: 20000,
      adjustments: [{ categoryId: 'cat1', reducePercent: 0.5 }],
    });
    expect(result.monthlySavings).toBe(1000);
    expect(result.annualSavings).toBe(12000);
    expect(result.baselineNet).toBe(13000);
    expect(result.adjustedNet).toBe(14000);
  });

  it('sums multiple simultaneous cuts', () => {
    const result = computeWhatIf({
      monthlySpendByCategory: new Map([
        ['cat1', 1000],
        ['cat2', 2000],
        ['cat3', 3000],
      ]),
      monthlyIncome: 10000,
      adjustments: [
        { categoryId: 'cat1', reducePercent: 1.0 }, // cut entirely
        { categoryId: 'cat2', reducePercent: 0.5 }, // halve
      ],
    });
    expect(result.monthlySavings).toBe(2000); // 1000 + 1000
    expect(result.adjustedNet).toBe(result.baselineNet + 2000);
  });

  it('ignores unknown categories gracefully', () => {
    const result = computeWhatIf({
      monthlySpendByCategory: new Map([['cat1', 500]]),
      monthlyIncome: 5000,
      adjustments: [{ categoryId: 'ghost', reducePercent: 1.0 }],
    });
    expect(result.monthlySavings).toBe(0);
  });

  it('handles zero income', () => {
    const result = computeWhatIf({
      monthlySpendByCategory: new Map([['cat1', 1000]]),
      monthlyIncome: 0,
      adjustments: [{ categoryId: 'cat1', reducePercent: 0.5 }],
    });
    expect(result.baselineNet).toBe(-1000);
    expect(result.adjustedNet).toBe(-500);
  });
});
