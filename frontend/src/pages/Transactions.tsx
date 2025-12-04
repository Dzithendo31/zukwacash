import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { transactionsApi, categoriesApi, accountsApi } from '../api/client';
import Card from '../components/Card';
import { formatCurrency, formatDate } from '../lib/utils';

export default function Transactions() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    search: '',
    accountId: '',
    categoryId: '',
    page: 1,
    pageSize: 20,
  });

  const { data: txData } = useQuery({
    queryKey: ['transactions', filters],
    queryFn: () => transactionsApi.getAll(filters).then((res) => res.data),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.getAll().then((res) => res.data),
  });

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.getAll().then((res) => res.data),
  });

  const updateCategoryMutation = useMutation({
    mutationFn: ({ id, categoryId }: { id: string; categoryId: string | null }) =>
      transactionsApi.updateCategory(id, categoryId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-800">Transactions</h1>

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Search description..."
            className="px-3 py-2 border rounded-lg"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
          />
          <select
            className="px-3 py-2 border rounded-lg"
            value={filters.accountId}
            onChange={(e) => setFilters({ ...filters, accountId: e.target.value, page: 1 })}
          >
            <option value="">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc._id} value={acc._id}>
                {acc.name}
              </option>
            ))}
          </select>
          <select
            className="px-3 py-2 border rounded-lg"
            value={filters.categoryId}
            onChange={(e) => setFilters({ ...filters, categoryId: e.target.value, page: 1 })}
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Transactions Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-2 text-sm font-semibold">Date</th>
                <th className="text-left py-3 px-2 text-sm font-semibold">Description</th>
                <th className="text-left py-3 px-2 text-sm font-semibold">Account</th>
                <th className="text-left py-3 px-2 text-sm font-semibold">Category</th>
                <th className="text-right py-3 px-2 text-sm font-semibold">Amount</th>
                <th className="text-center py-3 px-2 text-sm font-semibold">Flags</th>
              </tr>
            </thead>
            <tbody>
              {txData?.transactions.map((tx) => {
                const account = typeof tx.accountId === 'object' ? tx.accountId : null;
                const category = typeof tx.categoryId === 'object' ? tx.categoryId : null;

                return (
                  <tr key={tx._id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-2 text-sm">{formatDate(tx.date)}</td>
                    <td className="py-3 px-2 text-sm">{tx.description}</td>
                    <td className="py-3 px-2 text-sm">{account?.name || '-'}</td>
                    <td className="py-3 px-2 text-sm">
                      <select
                        value={category?._id || ''}
                        onChange={(e) =>
                          updateCategoryMutation.mutate({
                            id: tx._id,
                            categoryId: e.target.value || null,
                          })
                        }
                        className="px-2 py-1 border rounded text-xs"
                      >
                        <option value="">Uncategorized</option>
                        {categories.map((cat) => (
                          <option key={cat._id} value={cat._id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td
                      className={`py-3 px-2 text-sm font-medium text-right ${
                        tx.amount >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}
                    >
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3 px-2 text-center">
                      {tx.isTransfer && (
                        <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs mr-1">
                          Transfer
                        </span>
                      )}
                      {tx.isDuplicate && (
                        <span className="inline-block px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs">
                          Duplicate
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {txData && txData.totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            <button
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
              disabled={filters.page === 1}
              className="px-3 py-1 border rounded disabled:opacity-50"
            >
              Previous
            </button>
            <span className="px-3 py-1">
              Page {filters.page} of {txData.totalPages}
            </span>
            <button
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
              disabled={filters.page === txData.totalPages}
              className="px-3 py-1 border rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}
