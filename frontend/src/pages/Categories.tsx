import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { categoriesApi, budgetsApi } from '../api/client';
import Card from '../components/Card';
import { getCurrentMonth, formatCurrency } from '../lib/utils';

export default function Categories() {
  const queryClient = useQueryClient();
  const currentMonth = getCurrentMonth();
  const [newCategory, setNewCategory] = useState({ name: '', color: '#3b82f6' });
  const [budgetLimits, setBudgetLimits] = useState<Record<string, number>>({});

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.getAll().then((res) => res.data),
  });

  const { data: budgets = [] } = useQuery({
    queryKey: ['budgets', currentMonth],
    queryFn: () => budgetsApi.getAll(currentMonth).then((res) => res.data),
  });

  const createCategoryMutation = useMutation({
    mutationFn: categoriesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setNewCategory({ name: '', color: '#3b82f6' });
    },
  });

  const setBudgetMutation = useMutation({
    mutationFn: budgetsApi.createOrUpdate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
    },
  });

  const handleSetBudget = (categoryId: string) => {
    const limit = budgetLimits[categoryId];
    if (limit && limit > 0) {
      setBudgetMutation.mutate({ categoryId, month: currentMonth, limit });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-800">Categories & Budgets</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Create Category */}
        <Card title="Create Category">
          <div className="space-y-4">
            <input
              type="text"
              placeholder="Category Name"
              className="w-full px-3 py-2 border rounded-lg"
              value={newCategory.name}
              onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
            />
            <div className="flex gap-2 items-center">
              <input
                type="color"
                value={newCategory.color}
                onChange={(e) => setNewCategory({ ...newCategory, color: e.target.value })}
                className="w-12 h-10 border rounded"
              />
              <button
                onClick={() => createCategoryMutation.mutate(newCategory)}
                disabled={!newCategory.name}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:bg-gray-300"
              >
                Create
              </button>
            </div>
          </div>
        </Card>

        {/* Categories List */}
        <Card title="Categories">
          <div className="space-y-2">
            {categories.map((cat) => (
              <div key={cat._id} className="flex items-center gap-3 py-2 border-b">
                <div className="w-6 h-6 rounded" style={{ backgroundColor: cat.color }} />
                <span className="font-medium flex-1">{cat.name}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Budget Settings */}
      <Card title={`Set Monthly Budgets (${currentMonth})`}>
        <div className="space-y-4">
          {categories.map((cat) => {
            const existingBudget = budgets.find(
              (b) => (typeof b.categoryId === 'object' ? b.categoryId._id : b.categoryId) === cat._id
            );
            return (
              <div key={cat._id} className="flex items-center gap-4">
                <div className="flex-1 flex items-center gap-3">
                  <div className="w-4 h-4 rounded" style={{ backgroundColor: cat.color }} />
                  <span className="font-medium">{cat.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="Limit (ZAR)"
                    className="w-32 px-3 py-2 border rounded-lg text-sm"
                    defaultValue={existingBudget?.limit || ''}
                    onChange={(e) =>
                      setBudgetLimits({ ...budgetLimits, [cat._id]: parseFloat(e.target.value) || 0 })
                    }
                  />
                  <button
                    onClick={() => handleSetBudget(cat._id)}
                    className="px-3 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm"
                  >
                    Set
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
