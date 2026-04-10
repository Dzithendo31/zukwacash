import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Loader2, Target } from 'lucide-react';
import { categoriesApi, budgetsApi, analyticsApi } from '@/api/client';
import { getCurrentMonth, formatCurrency, getMonthName, cn } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

const DEFAULT_COLORS = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#84cc16',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
];

export default function Categories() {
  const queryClient = useQueryClient();
  const currentMonth = getCurrentMonth();
  const [newCategory, setNewCategory] = useState({ name: '', color: '#3b82f6' });
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.getAll().then((res) => res.data),
  });

  const { data: analytics } = useQuery({
    queryKey: ['analytics', currentMonth],
    queryFn: () => analyticsApi.getSummary(currentMonth).then((res) => res.data),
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
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const handleSetBudget = (categoryId: string) => {
    const raw = budgetDrafts[categoryId];
    const limit = parseFloat(raw ?? '');
    if (!isNaN(limit) && limit > 0) {
      setBudgetMutation.mutate({ categoryId, month: currentMonth, limit });
      setBudgetDrafts((prev) => {
        const next = { ...prev };
        delete next[categoryId];
        return next;
      });
    }
  };

  const budgetFor = (categoryId: string) =>
    budgets.find(
      (b) => (typeof b.categoryId === 'object' ? b.categoryId._id : b.categoryId) === categoryId
    );

  const usageFor = (categoryId: string) =>
    analytics?.budgetUsage.find((b) => b.categoryId === categoryId);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Organize spending and set monthly limits</p>
        <h2 className="text-2xl font-semibold tracking-tight">Categories & Budgets</h2>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Create category */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Create category</CardTitle>
            <CardDescription>Add a new spending category with a color.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cat-name">Name</Label>
              <Input
                id="cat-name"
                placeholder="e.g. Groceries"
                value={newCategory.name}
                onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {DEFAULT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Select color ${color}`}
                    onClick={() => setNewCategory({ ...newCategory, color })}
                    className={cn(
                      'h-7 w-7 rounded-full border-2 transition-transform hover:scale-110',
                      newCategory.color === color
                        ? 'border-foreground scale-110'
                        : 'border-transparent'
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
                <label className="relative cursor-pointer">
                  <div
                    className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-dashed border-border"
                    style={{ backgroundColor: newCategory.color }}
                  >
                    <Plus className="h-3 w-3 text-foreground mix-blend-difference" />
                  </div>
                  <input
                    type="color"
                    value={newCategory.color}
                    onChange={(e) => setNewCategory({ ...newCategory, color: e.target.value })}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>
            <Button
              className="w-full"
              onClick={() => createCategoryMutation.mutate(newCategory)}
              disabled={!newCategory.name || createCategoryMutation.isPending}
            >
              {createCategoryMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Create category
            </Button>
          </CardContent>
        </Card>

        {/* Categories list */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>All categories</CardTitle>
            <CardDescription>
              {categories.length} categor{categories.length === 1 ? 'y' : 'ies'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categories.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Tag className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium">No categories yet</p>
                <p className="text-xs text-muted-foreground">Create one to start organizing.</p>
              </div>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {categories.map((cat) => (
                  <li
                    key={cat._id}
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2.5"
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm font-medium">{cat.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Budgets */}
      <Card>
        <CardHeader>
          <CardTitle>Monthly budgets</CardTitle>
          <CardDescription>
            Set limits for {getMonthName(currentMonth)}. Changes apply to the current month only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Target className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium">No categories to budget</p>
              <p className="text-xs text-muted-foreground">
                Create a category above to set its budget.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {categories.map((cat) => {
                const existing = budgetFor(cat._id);
                const usage = usageFor(cat._id);
                const draftValue = budgetDrafts[cat._id] ?? '';
                const indicatorClass =
                  usage && usage.percentage >= 100
                    ? 'bg-destructive'
                    : usage && usage.percentage >= 80
                      ? 'bg-warning'
                      : 'bg-success';

                return (
                  <li key={cat._id} className="grid gap-3 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="text-sm font-medium">{cat.name}</span>
                        {usage?.overBudget && (
                          <Badge variant="destructive" className="ml-1">
                            Over budget
                          </Badge>
                        )}
                      </div>
                      {existing && usage && (
                        <div className="space-y-1.5">
                          <Progress
                            value={Math.min(usage.percentage, 100)}
                            indicatorClassName={indicatorClass}
                          />
                          <p className="text-xs tabular-nums text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {formatCurrency(usage.spent)}
                            </span>{' '}
                            of {formatCurrency(usage.limit)} · {usage.percentage.toFixed(0)}%
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 sm:justify-self-end">
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                          R
                        </span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          placeholder={existing?.limit.toString() || '0'}
                          className="h-9 w-32 pl-7 text-sm tabular-nums"
                          value={draftValue}
                          onChange={(e) =>
                            setBudgetDrafts((prev) => ({
                              ...prev,
                              [cat._id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSetBudget(cat._id);
                          }}
                        />
                      </div>
                      <Button
                        size="sm"
                        variant={draftValue ? 'default' : 'outline'}
                        onClick={() => handleSetBudget(cat._id)}
                        disabled={!draftValue || setBudgetMutation.isPending}
                      >
                        {existing ? 'Update' : 'Set'}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
