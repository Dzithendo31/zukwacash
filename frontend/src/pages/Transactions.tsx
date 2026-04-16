import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  ArrowLeftRight,
  CopyCheck,
  ChevronLeft,
  ChevronRight,
  Receipt,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { transactionsApi, categoriesApi, accountsApi } from '@/api/client';
import { categorizationApi, type BatchCategorizationResult } from '@/api/ai';
import { formatCurrency, formatDate, cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const ALL = '__all__';
const NONE = '__none__';

export default function Transactions() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    search: '',
    accountId: '',
    categoryId: '',
    page: 1,
    pageSize: 20,
  });

  const { data: txData, isLoading } = useQuery({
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

  // Rule-based bulk categorize for all uncategorized transactions. Uses the
  // rulesOnly flag so it never calls the AI fallback — free and local.
  const [lastCategorizeResult, setLastCategorizeResult] =
    useState<BatchCategorizationResult | null>(null);

  const categorizeMutation = useMutation({
    mutationFn: () =>
      categorizationApi.categorizeAll({ limit: 500, rulesOnly: true }).then((res) => res.data),
    onSuccess: (data) => {
      setLastCategorizeResult(data);
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const resetPage = (next: Partial<typeof filters>) =>
    setFilters((prev) => ({ ...prev, ...next, page: 1 }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            {txData?.total ? `${txData.total.toLocaleString()} total` : 'All activity'}
          </p>
          <h2 className="text-2xl font-semibold tracking-tight">Transactions</h2>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => categorizeMutation.mutate()}
            disabled={categorizeMutation.isPending}
            aria-label="Categorize uncategorized transactions"
          >
            {categorizeMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {categorizeMutation.isPending ? 'Categorizing…' : 'Categorize uncategorized'}
          </Button>
          {categorizeMutation.isError && (
            <p className="text-xs text-destructive">
              Failed to categorize — check backend logs.
            </p>
          )}
          {lastCategorizeResult && !categorizeMutation.isPending && (
            <p className="text-xs text-muted-foreground" data-testid="categorize-result">
              {lastCategorizeResult.applied > 0
                ? `Categorized ${lastCategorizeResult.applied} of ${lastCategorizeResult.processed} uncategorized`
                : lastCategorizeResult.processed === 0
                  ? 'Nothing to categorize — everything already tagged.'
                  : `No rules matched the ${lastCategorizeResult.processed} uncategorized transaction${
                      lastCategorizeResult.processed === 1 ? '' : 's'
                    }. Assign one manually to teach the engine.`}
            </p>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_220px_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search description..."
                className="pl-9"
                value={filters.search}
                onChange={(e) => resetPage({ search: e.target.value })}
              />
            </div>
            <Select
              value={filters.accountId || ALL}
              onValueChange={(v) => resetPage({ accountId: v === ALL ? '' : v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All accounts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All accounts</SelectItem>
                {accounts.map((acc) => (
                  <SelectItem key={acc._id} value={acc._id}>
                    {acc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={filters.categoryId || ALL}
              onValueChange={(v) => resetPage({ categoryId: v === ALL ? '' : v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat._id} value={cat._id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Desktop table */}
      <Card className="hidden md:block">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[110px]">Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="w-[160px]">Account</TableHead>
                <TableHead className="w-[200px]">Category</TableHead>
                <TableHead className="w-[140px] text-right">Amount</TableHead>
                <TableHead className="w-[140px]">Flags</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-sm text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : !txData?.transactions.length ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-16 text-center">
                    <EmptyState />
                  </TableCell>
                </TableRow>
              ) : (
                txData.transactions.map((tx) => {
                  const account = typeof tx.accountId === 'object' ? tx.accountId : null;
                  const category = typeof tx.categoryId === 'object' ? tx.categoryId : null;
                  const positive = tx.amount >= 0;

                  return (
                    <TableRow key={tx._id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(tx.date)}
                      </TableCell>
                      <TableCell className="max-w-[300px] truncate font-medium">
                        {tx.description}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {account?.name || '—'}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={category?._id || NONE}
                          onValueChange={(v) =>
                            updateCategoryMutation.mutate({
                              id: tx._id,
                              categoryId: v === NONE ? null : v,
                            })
                          }
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Uncategorized" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NONE}>Uncategorized</SelectItem>
                            {categories.map((cat) => (
                              <SelectItem key={cat._id} value={cat._id}>
                                <span className="flex items-center gap-2">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: cat.color }}
                                  />
                                  {cat.name}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell
                        className={cn(
                          'text-right font-semibold tabular-nums',
                          positive ? 'text-success' : 'text-foreground'
                        )}
                      >
                        {positive ? '+' : ''}
                        {formatCurrency(tx.amount)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {tx.isTransfer && (
                            <Badge variant="info">
                              <ArrowLeftRight className="mr-1 h-3 w-3" />
                              Transfer
                            </Badge>
                          )}
                          {tx.isDuplicate && (
                            <Badge variant="warning">
                              <CopyCheck className="mr-1 h-3 w-3" />
                              Duplicate
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Mobile card list */}
      <div className="space-y-2 md:hidden">
        {isLoading ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Loading...
            </CardContent>
          </Card>
        ) : !txData?.transactions.length ? (
          <Card>
            <CardContent className="py-16">
              <EmptyState />
            </CardContent>
          </Card>
        ) : (
          txData.transactions.map((tx) => {
            const category = typeof tx.categoryId === 'object' ? tx.categoryId : null;
            const account = typeof tx.accountId === 'object' ? tx.accountId : null;
            const positive = tx.amount >= 0;
            return (
              <Card key={tx._id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{tx.description}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatDate(tx.date)} · {account?.name || '—'}
                      </p>
                    </div>
                    <div
                      className={cn(
                        'shrink-0 text-sm font-semibold tabular-nums',
                        positive ? 'text-success' : 'text-foreground'
                      )}
                    >
                      {positive ? '+' : ''}
                      {formatCurrency(tx.amount)}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {category ? (
                      <span
                        className="inline-flex items-center gap-1.5 text-xs"
                        style={{ color: category.color }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: category.color }}
                        />
                        {category.name}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Uncategorized</span>
                    )}
                    {tx.isTransfer && (
                      <Badge variant="info">
                        <ArrowLeftRight className="mr-1 h-3 w-3" />
                        Transfer
                      </Badge>
                    )}
                    {tx.isDuplicate && (
                      <Badge variant="warning">
                        <CopyCheck className="mr-1 h-3 w-3" />
                        Duplicate
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {txData && txData.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {filters.page} of {txData.totalPages} · {txData.total.toLocaleString()} results
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={filters.page === 1}
              onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={filters.page === txData.totalPages}
              onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Receipt className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium">No transactions found</p>
      <p className="max-w-xs text-xs text-muted-foreground">
        Try clearing your filters or import a CSV from the Accounts page.
      </p>
    </div>
  );
}
