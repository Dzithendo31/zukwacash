export interface Account {
  _id: string;
  name: string;
  institution?: string;
  type: 'bank' | 'credit_card' | 'savings' | 'investment' | 'loan';
  accountNumberMasked: string;
  currentBalance?: number;
  createdAt: string;
}

export interface Transaction {
  _id: string;
  accountId: Account | string;
  date: string;
  description: string;
  amount: number;
  balanceAfter: number;
  categoryId?: Category | string | null;
  isDuplicate: boolean;
  isTransfer: boolean;
  createdAt: string;
}

export interface Category {
  _id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Budget {
  _id: string;
  categoryId: Category | string;
  month: string;
  limit: number;
  createdAt: string;
}

export interface BudgetUsage {
  budgetId: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  limit: number;
  spent: number;
  remaining: number;
  percentage: number;
  overBudget: boolean;
}

export interface CategorySpending {
  categoryId: string;
  name: string;
  color: string;
  total: number;
}

export interface AnalyticsSummary {
  month: string;
  netWorth: number;
  totalIncome: number;
  totalExpenses: number;
  categoryBreakdown: CategorySpending[];
  budgetUsage: BudgetUsage[];
}

export interface ImportResult {
  totalRows: number;
  importedCount: number;
  duplicateCount: number;
  autoCategorizedCount: number;
  errorCount: number;
  errors: Array<{ row: number; error: string }>;
  preview: Transaction[];
}
