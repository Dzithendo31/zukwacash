import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '../api/client';
import { getCurrentMonth, formatCurrency, getMonthName } from '../lib/utils';
import Card from '../components/Card';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

export default function Analytics() {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());

  const { data: analytics } = useQuery({
    queryKey: ['analytics', selectedMonth],
    queryFn: () => analyticsApi.getSummary(selectedMonth).then((res) => res.data),
  });

  const chartData = analytics?.categoryBreakdown.map((cat) => ({
    name: cat.name,
    value: cat.total,
    color: cat.color,
  })) || [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-800">Analytics</h1>
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-3 py-2 border rounded-lg"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <div className="text-sm text-gray-500 mb-1">Net Worth</div>
          <div className="text-2xl font-bold">{formatCurrency(analytics?.netWorth || 0)}</div>
        </Card>
        <Card>
          <div className="text-sm text-gray-500 mb-1">Income</div>
          <div className="text-2xl font-bold text-green-600">
            {formatCurrency(analytics?.totalIncome || 0)}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-gray-500 mb-1">Expenses</div>
          <div className="text-2xl font-bold text-red-600">
            {formatCurrency(analytics?.totalExpenses || 0)}
          </div>
        </Card>
      </div>

      <Card title={`Spending Breakdown - ${getMonthName(selectedMonth)}`}>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={400}>
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={120}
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
          <p className="text-gray-500 text-center py-12">No data for this period</p>
        )}
      </Card>

      <Card title="Category Details">
        <div className="space-y-2">
          {analytics?.categoryBreakdown.map((cat) => (
            <div key={cat.categoryId} className="flex justify-between items-center py-2 border-b">
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded" style={{ backgroundColor: cat.color }} />
                <span className="font-medium">{cat.name}</span>
              </div>
              <span className="font-semibold">{formatCurrency(cat.total)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
