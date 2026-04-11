import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// === Categorization ===

export interface CategorizationResult {
  categoryId: string | null;
  confidence: number;
  source: 'rule' | 'ai' | 'none';
  reasoning: string;
  ruleId?: string;
}

export interface BatchCategorizationResult {
  processed: number;
  applied: number;
  suggestedOnly: number;
  skipped: number;
  results: Array<{
    id: string;
    description: string;
    source: string;
    confidence: number;
    applied: boolean;
    categoryId: string | null;
  }>;
}

export const categorizationApi = {
  suggest: (transactionId: string) =>
    api.post<CategorizationResult>(`/categorization/suggest/${transactionId}`),
  /**
   * Run the batch categorizer. Pass `rulesOnly: true` to skip the AI
   * fallback — this is how the Transactions page "Categorize" button
   * works so it never costs API credits.
   */
  categorizeAll: (opts: { limit?: number; rulesOnly?: boolean } = {}) =>
    api.post<BatchCategorizationResult>('/categorization/categorize-all', {
      limit: opts.limit ?? 500,
      rulesOnly: opts.rulesOnly ?? false,
    }),
  normalizeMerchants: (descriptions: string[]) =>
    api.post<{ merchants: Array<{ original: string; normalized: string }> }>(
      '/categorization/normalize-merchants',
      { descriptions }
    ),
};

// === Insights ===

export interface DetectedSubscription {
  merchant: string;
  averageAmount: number;
  occurrences: number;
  firstSeen: string;
  lastSeen: string;
  intervalDays: number;
  confidence: number;
  nextExpectedDate: string;
}

export interface SpendingAnomaly {
  categoryId: string | null;
  categoryName: string;
  windowStart: string;
  windowEnd: string;
  currentSpend: number;
  historicalMean: number;
  historicalStddev: number;
  zScore: number;
  severity: 'mild' | 'moderate' | 'severe';
}

export interface NewMerchantFlag {
  transactionId: string;
  merchant: string;
  amount: number;
  date: string;
  description: string;
}

export interface CashFlowForecast {
  currentNetWorth: number;
  projectedEndOfMonth: number;
  daysRemaining: number;
  averageDailyNet: number;
  confidence: 'low' | 'medium' | 'high';
  assumptions: string[];
}

export interface MonthlyDigest {
  month: string;
  summary: string;
  stats: {
    totalIncome: number;
    totalExpenses: number;
    netCashFlow: number;
    topCategories: Array<{ name: string; amount: number }>;
    monthOverMonthChange: number;
  };
}

export interface SavingsRecommendation {
  title: string;
  category: string;
  currentMonthlySpend: number;
  proposedMonthlySpend: number;
  monthlySavings: number;
  rationale: string;
}

export const insightsApi = {
  subscriptions: () =>
    api.get<{ subscriptions: DetectedSubscription[] }>('/insights/subscriptions'),
  anomalies: () => api.get<{ anomalies: SpendingAnomaly[] }>('/insights/anomalies'),
  newMerchants: () => api.get<{ flags: NewMerchantFlag[] }>('/insights/new-merchants'),
  forecast: () => api.get<CashFlowForecast>('/insights/forecast'),
  digest: (month?: string) =>
    api.get<MonthlyDigest>('/insights/digest', { params: month ? { month } : {} }),
  savings: () =>
    api.get<{ recommendations: SavingsRecommendation[] }>('/insights/savings'),
};

// === Advanced ===

export interface NlQueryResult {
  parsed: {
    intent: 'sum' | 'count' | 'list' | 'average';
    explanation: string;
    filters: Record<string, unknown>;
    groupBy: string | null;
  };
  answer: {
    kind: 'scalar' | 'list' | 'grouped';
    value?: number;
    rows?: Array<Record<string, unknown>>;
    groups?: Array<{ key: string; value: number }>;
  };
}

export interface WhatIfResult {
  baselineMonthlySpend: number;
  baselineMonthlyIncome: number;
  baselineMonthlyNet: number;
  adjustedMonthlySpend: number;
  adjustedMonthlyNet: number;
  monthlySavings: number;
  annualSavings: number;
  adjustments: Array<{
    categoryId: string;
    categoryName: string;
    currentSpend: number;
    newSpend: number;
    savings: number;
  }>;
}

export const advancedApi = {
  nlQuery: (question: string) =>
    api.post<NlQueryResult>('/advanced/nl-query', { question }),
  whatIf: (adjustments: Array<{ categoryId: string; reducePercent: number }>) =>
    api.post<WhatIfResult>('/advanced/what-if', { adjustments }),
};

// === Goals ===

export interface Goal {
  _id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
}

export interface GoalProgress {
  goal: Goal;
  daysRemaining: number;
  monthsRemaining: number;
  requiredMonthlySavings: number;
  projectedMonthlySavings: number;
  onTrack: boolean;
  gapPerMonth: number;
  recommendation: string;
}

export const goalsApi = {
  list: () => api.get<{ goals: GoalProgress[] }>('/goals'),
  create: (data: {
    name: string;
    targetAmount: number;
    currentAmount?: number;
    targetDate: string;
  }) => api.post<Goal>('/goals', data),
  get: (id: string) => api.get<GoalProgress>(`/goals/${id}`),
  update: (id: string, data: Partial<Goal>) => api.patch<Goal>(`/goals/${id}`, data),
  delete: (id: string) => api.delete(`/goals/${id}`),
};
