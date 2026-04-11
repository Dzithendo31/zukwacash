import type { ReactNode } from 'react';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Calendar,
  PiggyBank,
  Wallet,
  TrendingUp,
  Receipt,
} from 'lucide-react';
import { analyticsApi, transactionsApi } from '@/api/client';
import { getCurrentMonth, formatCurrency, formatDateShort, getMonthName, cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  // @dec~ Month picker defaults to current month (YYYY-MM). User can scrub to
  // past months to view historical income/expenses — the net worth number
  // itself is all-time per ARCH-001 and does not change with this selection.
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());

  const { data: analytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ['analytics', selectedMonth],
    queryFn: () => analyticsApi.getSummary(selectedMonth).then((res) => res.data),
  });

  const { data: recentTransactions, isLoading: txLoading } = useQuery({
    queryKey: ['transactions', 'recent'],
    queryFn: () =>
      transactionsApi
        .getAll({ page: 1, pageSize: 8, includeDuplicates: false })
        .then((res) => res.data.transactions),
  });

  const chartData =
    analytics?.categoryBreakdown.map((cat) => ({
      name: cat.name,
      value: cat.total,
      color: cat.color,
    })) || [];

  const overBudgetItems = analytics?.budgetUsage.filter((b) => b.overBudget) || [];
  const netIncome = (analytics?.totalIncome ?? 0) - (analytics?.totalExpenses ?? 0);
  const savingsRate =
    analytics && analytics.totalIncome > 0
      ? Math.round((netIncome / analytics.totalIncome) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Hero greeting + net worth + month picker */}
      <section className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{getGreeting()}</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Total net worth</p>
            <div className="mt-1 flex items-baseline gap-3">
              {analyticsLoading ? (
                <Skeleton className="h-10 w-64" />
              ) : (
                <span className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
                  {formatCurrency(analytics?.netWorth || 0)}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Income &amp; expenses shown for {getMonthName(selectedMonth)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value || getCurrentMonth())}
                className="w-48 pl-9"
                aria-label="Select month"
              />
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/analytics">
                View analytics
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Over-budget alerts */}
      {overBudgetItems.length > 0 && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-start gap-3 p-4">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {overBudgetItems.length} budget{overBudgetItems.length > 1 ? 's' : ''} exceeded
              </p>
              <ul className="space-y-0.5 text-sm text-muted-foreground">
                {overBudgetItems.slice(0, 3).map((item) => (
                  <li key={item.budgetId}>
                    <span className="font-medium text-foreground">{item.categoryName}</span> over
                    by {formatCurrency(Math.abs(item.remaining))}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stat cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Wallet className="h-4 w-4" />}
          label="Net worth"
          value={formatCurrency(analytics?.netWorth || 0)}
          loading={analyticsLoading}
        />
        <StatCard
          icon={<ArrowDownRight className="h-4 w-4" />}
          label="Income this month"
          value={formatCurrency(analytics?.totalIncome || 0)}
          tint="success"
          loading={analyticsLoading}
        />
        <StatCard
          icon={<ArrowUpRight className="h-4 w-4" />}
          label="Expenses this month"
          value={formatCurrency(analytics?.totalExpenses || 0)}
          tint="destructive"
          loading={analyticsLoading}
        />
        <StatCard
          icon={<PiggyBank className="h-4 w-4" />}
          label="Savings rate"
          value={`${savingsRate}%`}
          caption={netIncome >= 0 ? `+${formatCurrency(netIncome)} saved` : `${formatCurrency(netIncome)} overspent`}
          tint={netIncome >= 0 ? 'success' : 'destructive'}
          loading={analyticsLoading}
        />
      </section>

      {/* Spending + budgets row */}
      <section className="grid gap-4 lg:grid-cols-5">
        {/* Spending by category */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Spending by category</CardTitle>
            <CardDescription>{getMonthName(selectedMonth)}</CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <div className="flex flex-col gap-4">
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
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
                </div>
                <div className="space-y-1.5">
                  {chartData.slice(0, 5).map((entry) => (
                    <div key={entry.name} className="flex items-center gap-3 text-sm">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="flex-1 truncate text-foreground">{entry.name}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatCurrency(entry.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyHint
                icon={<TrendingUp className="h-5 w-5" />}
                title="No spending yet"
                body="Import a CSV on your accounts page to see category breakdowns."
              />
            )}
          </CardContent>
        </Card>

        {/* Budget progress */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Budget progress</CardTitle>
              <CardDescription>{getMonthName(selectedMonth)}</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/categories">
                Manage
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {analytics?.budgetUsage.length ? (
              <div className="space-y-5">
                {analytics.budgetUsage.slice(0, 5).map((budget) => {
                  const pct = Math.min(budget.percentage, 100);
                  const indicatorClass =
                    budget.percentage >= 100
                      ? 'bg-destructive'
                      : budget.percentage >= 80
                        ? 'bg-warning'
                        : 'bg-success';
                  return (
                    <div key={budget.budgetId} className="space-y-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: budget.categoryColor }}
                          />
                          <span className="text-sm font-medium">{budget.categoryName}</span>
                          {budget.overBudget && (
                            <Badge variant="destructive" className="ml-1">
                              Over
                            </Badge>
                          )}
                        </div>
                        <div className="text-right text-xs tabular-nums text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {formatCurrency(budget.spent)}
                          </span>{' '}
                          / {formatCurrency(budget.limit)}
                        </div>
                      </div>
                      <Progress value={pct} indicatorClassName={indicatorClass} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyHint
                icon={<PiggyBank className="h-5 w-5" />}
                title="No budgets set"
                body="Set monthly limits on the Categories page to track your progress."
                action={
                  <Button asChild size="sm">
                    <Link to="/categories">Set budgets</Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>
      </section>

      {/* Recent transactions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent transactions</CardTitle>
            <CardDescription>Latest activity across all accounts</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/transactions">
              See all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="pt-0">
          {txLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : recentTransactions && recentTransactions.length > 0 ? (
            <ul className="divide-y divide-border">
              {recentTransactions.map((tx) => {
                const category =
                  tx.categoryId && typeof tx.categoryId === 'object' ? tx.categoryId : null;
                const positive = tx.amount >= 0;
                return (
                  <li key={tx._id} className="flex items-center gap-3 py-3">
                    <div
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                        positive
                          ? 'bg-success/10 text-success'
                          : 'bg-destructive/10 text-destructive'
                      )}
                    >
                      {positive ? (
                        <ArrowDownRight className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {tx.description}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{formatDateShort(tx.date)}</span>
                        {category && (
                          <>
                            <Separator orientation="vertical" className="h-3" />
                            <span
                              className="inline-flex items-center gap-1.5"
                              style={{ color: category.color }}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: category.color }}
                              />
                              {category.name}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div
                      className={cn(
                        'text-sm font-semibold tabular-nums',
                        positive ? 'text-success' : 'text-foreground'
                      )}
                    >
                      {positive ? '+' : ''}
                      {formatCurrency(tx.amount)}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyHint
              icon={<Receipt className="h-5 w-5" />}
              title="No transactions yet"
              body="Create an account and upload a CSV to get started."
              action={
                <Button asChild size="sm">
                  <Link to="/accounts">Go to accounts</Link>
                </Button>
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: string;
  caption?: string;
  tint?: 'default' | 'success' | 'destructive';
  loading?: boolean;
}

function StatCard({ icon, label, value, caption, tint = 'default', loading }: StatCardProps) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">{label}</span>
          <div
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-lg',
              tint === 'success'
                ? 'bg-success/10 text-success'
                : tint === 'destructive'
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-muted text-muted-foreground'
            )}
          >
            {icon}
          </div>
        </div>
        <div className="mt-3">
          {loading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          )}
          {caption && !loading && (
            <p
              className={cn(
                'mt-1 text-xs',
                tint === 'destructive' ? 'text-destructive' : 'text-muted-foreground'
              )}
            >
              {caption}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface EmptyHintProps {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}

function EmptyHint({ icon, title, body, action }: EmptyHintProps) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {icon}
      </div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="max-w-xs text-xs text-muted-foreground">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
