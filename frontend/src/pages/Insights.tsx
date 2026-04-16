import { useQuery } from '@tanstack/react-query';
import { insightsApi } from '@/api/ai';

/**
 * AI-powered insights page: subscriptions, anomalies, new merchants,
 * forecast, monthly digest, and savings recommendations. All data comes
 * from /api/insights endpoints. The styling is intentionally minimal —
 * wire it into the shadcn layout however you prefer.
 */
export default function Insights() {
  const subs = useQuery({
    queryKey: ['insights', 'subscriptions'],
    queryFn: () => insightsApi.subscriptions().then((r) => r.data),
  });
  const anomalies = useQuery({
    queryKey: ['insights', 'anomalies'],
    queryFn: () => insightsApi.anomalies().then((r) => r.data),
  });
  const newMerchants = useQuery({
    queryKey: ['insights', 'new-merchants'],
    queryFn: () => insightsApi.newMerchants().then((r) => r.data),
  });
  const forecast = useQuery({
    queryKey: ['insights', 'forecast'],
    queryFn: () => insightsApi.forecast().then((r) => r.data),
  });
  const digest = useQuery({
    queryKey: ['insights', 'digest'],
    queryFn: () => insightsApi.digest().then((r) => r.data),
  });
  const savings = useQuery({
    queryKey: ['insights', 'savings'],
    queryFn: () => insightsApi.savings().then((r) => r.data),
  });

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Insights</h1>

      <section>
        <h2 className="text-lg font-semibold mb-2">Cash Flow Forecast</h2>
        {forecast.isLoading && <p>Loading forecast…</p>}
        {forecast.data && (
          <div className="border rounded p-4">
            <p>
              Current net worth: <strong>R{forecast.data.currentNetWorth.toFixed(0)}</strong>
            </p>
            <p>
              Projected end of month:{' '}
              <strong>R{forecast.data.projectedEndOfMonth.toFixed(0)}</strong>
            </p>
            <p>
              Avg daily net: R{forecast.data.averageDailyNet.toFixed(0)} (
              {forecast.data.daysRemaining} days left)
            </p>
            <p className="text-sm text-muted-foreground">
              Confidence: {forecast.data.confidence}
            </p>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-2">Monthly Digest</h2>
        {digest.isLoading && <p>Generating digest…</p>}
        {digest.data && (
          <div className="border rounded p-4 whitespace-pre-wrap">
            <p className="text-sm text-muted-foreground mb-2">{digest.data.month}</p>
            <p>{digest.data.summary}</p>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-2">Savings Recommendations</h2>
        {savings.isLoading && <p>Thinking…</p>}
        {savings.data?.recommendations.map((rec, i) => (
          <div key={i} className="border rounded p-4 mb-2">
            <h3 className="font-semibold">{rec.title}</h3>
            <p>
              Cut R{rec.currentMonthlySpend.toFixed(0)} →{' '}
              R{rec.proposedMonthlySpend.toFixed(0)} ={' '}
              <strong>R{rec.monthlySavings.toFixed(0)}/mo</strong>
            </p>
            <p className="text-sm text-muted-foreground">{rec.rationale}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-2">Subscriptions Detected</h2>
        {subs.isLoading && <p>Scanning…</p>}
        {subs.data?.subscriptions.length === 0 && <p>None detected.</p>}
        {subs.data?.subscriptions.map((sub, i) => (
          <div key={i} className="border rounded p-3 mb-2 flex justify-between">
            <div>
              <strong>{sub.merchant}</strong>
              <p className="text-sm text-muted-foreground">
                Every {sub.intervalDays} days · {sub.occurrences} times
              </p>
            </div>
            <div className="text-right">
              <strong>R{sub.averageAmount.toFixed(0)}</strong>
              <p className="text-sm text-muted-foreground">
                Next: {new Date(sub.nextExpectedDate).toLocaleDateString()}
              </p>
            </div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-2">Anomalies This Week</h2>
        {anomalies.isLoading && <p>Analysing…</p>}
        {anomalies.data?.anomalies.length === 0 && <p>Nothing unusual.</p>}
        {anomalies.data?.anomalies.map((a, i) => (
          <div key={i} className="border rounded p-3 mb-2">
            <strong>{a.categoryName}</strong> — {a.severity}
            <p>
              R{a.currentSpend.toFixed(0)} this week vs R{a.historicalMean.toFixed(0)} avg
              (z={a.zScore.toFixed(1)})
            </p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-2">New Merchants</h2>
        {newMerchants.isLoading && <p>Scanning…</p>}
        {newMerchants.data?.flags.length === 0 && <p>No new merchants in the last 2 weeks.</p>}
        {newMerchants.data?.flags.map((f, i) => (
          <div key={i} className="border rounded p-3 mb-2">
            <strong>{f.merchant}</strong> — R{Math.abs(f.amount).toFixed(0)}
            <p className="text-sm text-muted-foreground">
              {f.description} · {new Date(f.date).toLocaleDateString()}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
