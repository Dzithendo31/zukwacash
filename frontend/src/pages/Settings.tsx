import { Monitor, Moon, Sun, Palette, Coins, Database } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { accountsApi, categoriesApi } from '@/api/client';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useTheme } from '@/components/theme-provider';
import { cn } from '@/lib/utils';

type ThemeOption = 'light' | 'dark' | 'system';

const THEME_OPTIONS: { value: ThemeOption; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export default function Settings() {
  const { theme, setTheme } = useTheme();

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.getAll().then((res) => res.data),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.getAll().then((res) => res.data),
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Customize how ZukwaCash looks and works</p>
        <h2 className="text-2xl font-semibold tracking-tight">Settings</h2>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Appearance */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground">
                <Palette className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>Switch between light and dark mode.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
                const active = theme === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTheme(value)}
                    className={cn(
                      'group flex flex-col items-start gap-2 rounded-lg border p-4 text-left transition-all',
                      active
                        ? 'border-foreground bg-accent'
                        : 'border-border bg-background hover:bg-accent/50'
                    )}
                  >
                    <div
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-md transition-colors',
                        active
                          ? 'bg-foreground text-background'
                          : 'bg-muted text-muted-foreground group-hover:bg-secondary'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-medium">{label}</span>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Currency */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground">
                <Coins className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>Currency</CardTitle>
                <CardDescription>Display preferences</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border border-border bg-muted/40 p-4">
              <p className="text-xs text-muted-foreground">Active currency</p>
              <p className="mt-1 text-lg font-semibold">ZAR — South African Rand</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Multi-currency support coming soon.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Data overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Your data</CardTitle>
              <CardDescription>A snapshot of what's in your database.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <DataStat label="Accounts" value={accounts.length} />
            <DataStat label="Categories" value={categories.length} />
            <DataStat label="Encryption" value="AES-256-GCM" isText />
          </div>
          <Separator className="my-6" />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Export &amp; backup</p>
              <p className="text-xs text-muted-foreground">CSV and JSON export are on the roadmap.</p>
            </div>
            <Button variant="outline" size="sm" disabled>
              Coming soon
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* About */}
      <Card>
        <CardHeader>
          <CardTitle>About ZukwaCash</CardTitle>
          <CardDescription>
            A single-user personal finance tracker for South African Rands. Built with React,
            TypeScript, Tailwind, and shadcn/ui.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>v1.0</span>
            <Separator orientation="vertical" className="h-3" />
            <span>Designed for local, single-user use</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface DataStatProps {
  label: string;
  value: number | string;
  isText?: boolean;
}

function DataStat({ label, value, isText }: DataStatProps) {
  return (
    <div className="rounded-lg border border-border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('mt-1 font-semibold', isText ? 'text-sm' : 'text-2xl tabular-nums')}>
        {value}
      </p>
    </div>
  );
}
