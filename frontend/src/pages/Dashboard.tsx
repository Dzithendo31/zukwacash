import { useQuery } from '@tanstack/react-query';
import { analyticsApi, transactionsApi } from '../api/client';
import { getCurrentMonth, formatCurrency, formatDate } from '../lib/utils';
import Card from '../components/Card';
import ProgressBar from '../components/ProgressBar';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

export default function Dashboard() {
  const currentMonth = getCurrentMonth();

  const { data: analytics } = useQuery({
    queryKey: ['analytics', currentMonth],
    queryFn: () => analyticsApi.getSummary(currentMonth).then((res) => res.data),
  });

  const { data: recentTransactions } = useQuery({
    queryKey: ['transactions', 'recent'],
    queryFn: () =>
      transactionsApi
        .getAll({ page: 1, pageSize: 10, includeDuplicates: false })
        .then((res) => res.data.transactions),
  });

  const chartData = analytics?.categoryBreakdown.map((cat) => ({
    name: cat.name,
    value: cat.total,
    color: cat.color,
  })) || [];

  const overBudgetItems = analytics?.budgetUsage.filter((b) => b.overBudget) || [];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-800">Dashboard</h1>

      {/* Alerts */}
      {overBudgetItems.length > 0 && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded">
          <h3 className="font-semibold text-red-800 mb-2">Budget Alerts</h3>
          {overBudgetItems.map((item) => (
            <p key={item.budgetId} className="text-red-700 text-sm">
              You've exceeded your <strong>{item.categoryName}</strong> budget by{' '}
              <strong>{formatCurrency(Math.abs(item.remaining))}</strong> this month.
            </p>
          ))}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <div className="text-sm text-gray-500 mb-1">Net Worth</div>
          <div className="text-3xl font-bold text-gray-800">
            {formatCurrency(analytics?.netWorth || 0)}
          </div>
        </Card>

        <Card>
          <div className="text-sm text-gray-500 mb-1">Total Income (This Month)</div>
          <div className="text-3xl font-bold text-green-600">
            {formatCurrency(analytics?.totalIncome || 0)}
          </div>
        </Card>

        <Card>
          <div className="text-sm text-gray-500 mb-1">Total Expenses (This Month)</div>
          <div className="text-3xl font-bold text-red-600">
            {formatCurrency(analytics?.totalExpenses || 0)}
          </div>
        </Card>
      </div>

      {/* Charts and Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spending by Category */}
        <Card title="Spending by Category">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => formatCurrency(value)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-500 text-center py-8">No spending data for this month</p>
          )}
        </Card>

        {/* Budget Progress */}
        <Card title="Budget Progress">
          <div className="space-y-4">
            {analytics?.budgetUsage.length ? (
              analytics.budgetUsage.map((budget) => (
                <div key={budget.budgetId}>
                  <div className="flex justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700">
                      {budget.categoryName}
                    </span>
                    <span className="text-sm text-gray-600">
                      {formatCurrency(budget.spent)} / {formatCurrency(budget.limit)}
                    </span>
                  </div>
                  <ProgressBar percentage={budget.percentage} />
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-8">No budgets set for this month</p>
            )}
          </div>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card title="Recent Transactions">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-2 text-sm font-semibold text-gray-700">Date</th>
                <th className="text-left py-3 px-2 text-sm font-semibold text-gray-700">Description</th>
                <th className="text-left py-3 px-2 text-sm font-semibold text-gray-700">Category</th>
                <th className="text-right py-3 px-2 text-sm font-semibold text-gray-700">Amount</th>
              </tr>
            </thead>
            <tbody>
              {recentTransactions?.slice(0, 10).map((tx) => (
                <tr key={tx._id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-2 text-sm text-gray-600">{formatDate(tx.date)}</td>
                  <td className="py-3 px-2 text-sm text-gray-800">{tx.description}</td>
                  <td className="py-3 px-2 text-sm">
                    {tx.categoryId && typeof tx.categoryId === 'object' ? (
                      <span
                        className="inline-block px-2 py-1 rounded text-xs"
                        style={{ backgroundColor: tx.categoryId.color + '20', color: tx.categoryId.color }}
                      >
                        {tx.categoryId.name}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-xs">Uncategorized</span>
                    )}
                  </td>
                  <td className={`py-3 px-2 text-sm font-medium text-right ${tx.amount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(tx.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
