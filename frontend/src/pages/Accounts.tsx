import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CreditCard,
  Landmark,
  PiggyBank,
  TrendingUp,
  Plus,
  Upload,
  CheckCircle2,
  AlertCircle,
  CopyCheck,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { accountsApi } from '@/api/client';
import { formatCurrency, cn } from '@/lib/utils';
import type { Account, ImportResult } from '@/types';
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
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';

type AccountType = Account['type'];

const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'bank', label: 'Bank' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'savings', label: 'Savings' },
  { value: 'investment', label: 'Investment' },
  { value: 'loan', label: 'Loan' },
];

const ACCOUNT_ICONS: Record<AccountType, ReactNode> = {
  bank: <Landmark className="h-4 w-4" />,
  credit_card: <CreditCard className="h-4 w-4" />,
  savings: <PiggyBank className="h-4 w-4" />,
  investment: <TrendingUp className="h-4 w-4" />,
  loan: <Building2 className="h-4 w-4" />,
};

const ACCOUNT_LABELS: Record<AccountType, string> = {
  bank: 'Bank',
  credit_card: 'Credit Card',
  savings: 'Savings',
  investment: 'Investment',
  loan: 'Loan',
};

export default function Accounts() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [uploadResult, setUploadResult] = useState<ImportResult | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [newAccount, setNewAccount] = useState({
    name: '',
    institution: '',
    type: 'bank' as AccountType,
    accountNumberMasked: '',
  });

  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.getAll().then((res) => res.data),
  });

  const createMutation = useMutation({
    mutationFn: accountsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setCreateOpen(false);
      setNewAccount({ name: '', institution: '', type: 'bank', accountNumberMasked: '' });
    },
  });

  const uploadMutation = useMutation({
    mutationFn: ({ accountId, file }: { accountId: string; file: File }) =>
      accountsApi.importCSV(accountId, file),
    onSuccess: (response) => {
      setUploadResult(response.data);
      setUploadingId(null);
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
    onError: () => {
      setUploadingId(null);
    },
  });

  const handleFileUpload = (accountId: string, file: File) => {
    setUploadingId(accountId);
    uploadMutation.mutate({ accountId, file });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-muted-foreground">
            {accounts.length} account{accounts.length !== 1 ? 's' : ''} connected
          </p>
          <h2 className="text-2xl font-semibold tracking-tight">Your accounts</h2>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Add account
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create new account</DialogTitle>
              <DialogDescription>
                Add a bank, credit card, savings, investment, or loan account.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="account-name">Account name</Label>
                <Input
                  id="account-name"
                  placeholder="e.g. FNB Cheque"
                  value={newAccount.name}
                  onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="institution">Institution</Label>
                <Input
                  id="institution"
                  placeholder="e.g. First National Bank (optional)"
                  value={newAccount.institution}
                  onChange={(e) =>
                    setNewAccount({ ...newAccount, institution: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Account type</Label>
                <Select
                  value={newAccount.type}
                  onValueChange={(v) =>
                    setNewAccount({ ...newAccount, type: v as AccountType })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mask">Account number (masked)</Label>
                <Input
                  id="mask"
                  placeholder="****1234"
                  value={newAccount.accountNumberMasked}
                  onChange={(e) =>
                    setNewAccount({ ...newAccount, accountNumberMasked: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createMutation.mutate(newAccount)}
                disabled={!newAccount.name || createMutation.isPending}
              >
                {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Create account
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Account grid */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="h-24 animate-pulse rounded-md bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Landmark className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium">No accounts yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Create your first account to start tracking transactions.
              </p>
            </div>
            <Button className="mt-2" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Add your first account
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((account) => (
            <AccountCard
              key={account._id}
              account={account}
              uploading={uploadingId === account._id}
              onUpload={(file) => handleFileUpload(account._id, file)}
            />
          ))}
        </div>
      )}

      {/* Import result dialog */}
      <Dialog open={!!uploadResult} onOpenChange={(o) => !o && setUploadResult(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import complete</DialogTitle>
            <DialogDescription>
              {uploadResult?.totalRows ?? 0} row{(uploadResult?.totalRows ?? 0) !== 1 ? 's' : ''} processed.
            </DialogDescription>
          </DialogHeader>
          {uploadResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <ImportStat
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  label="Imported"
                  value={uploadResult.importedCount}
                  tint="success"
                />
                <ImportStat
                  icon={<Sparkles className="h-4 w-4" />}
                  label="Auto-categorized"
                  value={uploadResult.autoCategorizedCount ?? 0}
                  tint="success"
                />
                <ImportStat
                  icon={<CopyCheck className="h-4 w-4" />}
                  label="Duplicates"
                  value={uploadResult.duplicateCount}
                  tint="warning"
                />
                <ImportStat
                  icon={<AlertCircle className="h-4 w-4" />}
                  label="Errors"
                  value={uploadResult.errorCount}
                  tint="destructive"
                />
              </div>
              {uploadResult.errors && uploadResult.errors.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Errors</p>
                    <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-border bg-muted/40 p-3 text-xs scrollbar-thin">
                      {uploadResult.errors.map((err, i) => (
                        <div key={i} className="text-destructive">
                          <span className="font-medium">Row {err.row}:</span> {err.error}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setUploadResult(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface AccountCardProps {
  account: Account;
  uploading: boolean;
  onUpload: (file: File) => void;
}

function AccountCard({ account, uploading, onUpload }: AccountCardProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const balance = account.currentBalance || 0;
  const isDebt = account.type === 'credit_card' || account.type === 'loan';

  return (
    <Card className="overflow-hidden">
      <CardHeader className="gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-foreground">
              {ACCOUNT_ICONS[account.type]}
            </div>
            <div>
              <CardTitle className="text-sm">{account.name}</CardTitle>
              <CardDescription className="text-xs">
                {account.institution || 'No institution'}
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline" className="shrink-0">
            {ACCOUNT_LABELS[account.type]}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-xs text-muted-foreground">
            {isDebt ? 'Outstanding' : 'Available balance'}
          </p>
          <p
            className={cn(
              'mt-1 text-2xl font-semibold tabular-nums',
              isDebt && balance > 0 && 'text-destructive'
            )}
          >
            {formatCurrency(balance)}
          </p>
          {account.accountNumberMasked && (
            <p className="mt-1 text-xs font-mono text-muted-foreground">
              {account.accountNumberMasked}
            </p>
          )}
        </div>

        <Separator />

        <div>
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onUpload(file);
                e.target.value = '';
              }
            }}
          />
          <Button
            variant="outline"
            className="w-full"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Import CSV
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface ImportStatProps {
  icon: ReactNode;
  label: string;
  value: number;
  tint: 'success' | 'warning' | 'destructive';
}

function ImportStat({ icon, label, value, tint }: ImportStatProps) {
  const tintClasses = {
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    destructive: 'bg-destructive/10 text-destructive',
  };
  return (
    <div className="rounded-lg border border-border p-3">
      <div className={cn('flex h-7 w-7 items-center justify-center rounded-md', tintClasses[tint])}>
        {icon}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}
