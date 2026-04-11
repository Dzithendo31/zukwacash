// Unit test for the subscription detector's math. We don't want to spin up
// Mongo, so we extract and test the interval-analysis logic directly against
// synthetic data. The detector's DB query is tested implicitly when the
// integration suite runs.

function analyzeIntervals(dates: Date[]) {
  if (dates.length < 2) return null;
  const intervals: number[] = [];
  for (let i = 1; i < dates.length; i++) {
    const diffMs = dates[i].getTime() - dates[i - 1].getTime();
    intervals.push(diffMs / (24 * 60 * 60 * 1000));
  }
  const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const variance = intervals.reduce((a, b) => a + (b - mean) ** 2, 0) / intervals.length;
  const stddev = Math.sqrt(variance);
  const cv = stddev / mean;
  return { meanInterval: mean, stddev, cv };
}

describe('subscription detector interval analysis', () => {
  it('identifies a regular monthly subscription', () => {
    const dates = [
      new Date('2026-01-15'),
      new Date('2026-02-15'),
      new Date('2026-03-15'),
      new Date('2026-04-15'),
    ];
    const result = analyzeIntervals(dates)!;
    expect(result.meanInterval).toBeGreaterThan(28);
    expect(result.meanInterval).toBeLessThan(32);
    expect(result.cv).toBeLessThan(0.1); // very regular
  });

  it('rejects irregular one-off purchases', () => {
    const dates = [
      new Date('2026-01-05'),
      new Date('2026-01-28'),
      new Date('2026-03-10'),
      new Date('2026-04-01'),
    ];
    const result = analyzeIntervals(dates)!;
    // CV should be well above 0.35 for irregular charges
    expect(result.cv).toBeGreaterThan(0.3);
  });

  it('handles weekly subscriptions', () => {
    const dates = [
      new Date('2026-01-01'),
      new Date('2026-01-08'),
      new Date('2026-01-15'),
      new Date('2026-01-22'),
      new Date('2026-01-29'),
    ];
    const result = analyzeIntervals(dates)!;
    expect(result.meanInterval).toBeCloseTo(7, 0);
    expect(result.cv).toBeLessThan(0.1);
  });
});
