import type { ReactNode } from 'react';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Calendar, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { analyticsApi } from '@/api/client';
import { getCurrentMonth, formatCurrency, getMonthName, cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

export default function Analytics() {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['analytics', selectedMonth],
    queryFn: () => analyticsApi.getSummary(selectedMonth).then((res) => res.data),
  });

  const chartData =
    analytics?.categoryBreakdown.map((cat) => ({
      name: cat.name,
      value: cat.total,
      color: cat.color,
    })) || [];

  const totalSpending =
    analytics?.categoryBreakdown.reduce((sum, c) => sum + c.total, 0) || 0;

  const netIncome = (analytics?.totalIncome ?? 0) - (analytics?.totalExpenses ?? 0);

  return (
    <div className="space-y-6">
      {/* Header with month picker */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-muted-foreground">Financial analysis</p>
          <h2 className="text-2xl font-semibold tracking-tight">{getMonthName(selectedMonth)}</h2>
        </div>
        <div className="relative w-full sm:w-auto">
          <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="pl-9 sm:w-56"
          />
        </div>
      </div>

      {/* Summary tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryTile
          icon={<Wallet className="h-4 w-4" />}
          label="Net worth"
          value={formatCurrency(analytics?.netWorth || 0)}
          loading={isLoading}
        />
        <SummaryTile
          icon={<TrendingUp className="h-4 w-4" />}
          label="Income"
          value={formatCurrency(analytics?.totalIncome || 0)}
          tint="success"
          loading={isLoading}
        />
        <SummaryTile
          icon={<TrendingDown className="h-4 w-4" />}
          label="Expenses"
          value={formatCurrency(analytics?.totalExpenses || 0)}
          tint="destructive"
          loading={isLoading}
        />
        <SummaryTile
          icon={<TrendingUp className="h-4 w-4" />}
          label="Net"
          value={formatCurrency(netIncome)}
          tint={netIncome >= 0 ? 'success' : 'destructive'}
          loading={isLoading}
        />
      </div>

      {/* Chart + breakdown */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Spending breakdown</CardTitle>
            <CardDescription>{getMonthName(selectedMonth)}</CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <div className="relative h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={80}
                      outerRadius={110}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => formatCurrency(value)}
                      contentStyle={{
                        background: 'hsl(var(--popover))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      labelStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {formatCurrency(totalSpending)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex h-[280px] items-center justify-center text-center">
                <div>
                  <p className="text-sm font-medium text-foreground">No spending data</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Try a different month or import transactions.
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Category details</CardTitle>
            <CardDescription>
              Sorted by amount spent {chartData.length > 0 && `(${chartData.length} categories)`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analytics?.categoryBreakdown.length ? (
              <ul className="space-y-4">
                {[...analytics.categoryBreakdown]
                  .sort((a, b) => b.total - a.total)
                  .map((cat) => {
                    const pct = totalSpending > 0 ? (cat.total / totalSpending) * 100 : 0;
                    return (
                      <li key={cat.categoryId} className="space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="truncate text-sm font-medium">{cat.name}</span>
                          </div>
                          <div className="flex items-baseline gap-2">
                            <span className="text-sm font-semibold tabular-nums">
                              {formatCurrency(cat.total)}
                            </span>
                            <span className="w-10 text-right text-xs text-muted-foreground">
                              {pct.toFixed(0)}%
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: cat.color,
                            }}
                          />
                        </div>
                      </li>
                    );
                  })}
              </ul>
            ) : (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No categorized spending for this period.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

interface SummaryTileProps {
  icon: ReactNode;
  label: string;
  value: string;
  tint?: 'default' | 'success' | 'destructive';
  loading?: boolean;
}

function SummaryTile({ icon, label, value, tint = 'default', loading }: SummaryTileProps) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-lg',
              tint === 'success'
                ? 'bg-success/10 text-success'
                : tint === 'destructive'
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-muted text-muted-foreground'
            )}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">{label}</p>
            {loading ? (
              <Skeleton className="mt-1 h-6 w-24" />
            ) : (
              <p className="truncate text-lg font-semibold tabular-nums">{value}</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
