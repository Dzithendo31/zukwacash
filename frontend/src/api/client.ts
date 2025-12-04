import axios from 'axios';
import type {
  Account,
  Transaction,
  Category,
  Budget,
  AnalyticsSummary,
  ImportResult,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Accounts
export const accountsApi = {
  getAll: () => api.get<Account[]>('/accounts'),
  create: (data: Partial<Account>) => api.post<Account>('/accounts', data),
  importCSV: (accountId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<ImportResult>(`/accounts/${accountId}/import-csv`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

// Transactions
export const transactionsApi = {
  getAll: (params?: {
    accountId?: string;
    categoryId?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    pageSize?: number;
    includeDuplicates?: boolean;
    includeTransfers?: boolean;
  }) => api.get<{
    transactions: Transaction[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }>('/transactions', { params }),
  markDuplicates: (transactionIds: string[], duplicateOf?: string) =>
    api.post('/transactions/mark-duplicates', { transactionIds, duplicateOf }),
  updateCategory: (id: string, categoryId: string | null) =>
    api.patch<Transaction>(`/transactions/${id}/category`, { categoryId }),
};

// Categories
export const categoriesApi = {
  getAll: () => api.get<Category[]>('/categories'),
  create: (data: { name: string; color?: string }) => api.post<Category>('/categories', data),
};

// Budgets
export const budgetsApi = {
  getAll: (month?: string) => api.get<Budget[]>('/budgets', { params: { month } }),
  createOrUpdate: (data: { categoryId: string; month: string; limit: number }) =>
    api.post<Budget>('/budgets', data),
};

// Analytics
export const analyticsApi = {
  getSummary: (month: string) =>
    api.get<AnalyticsSummary>('/analytics/summary', { params: { month } }),
};
