import axios from 'axios';
import { api, setAccessToken } from './api';
import type {
  AnalyticsReport, BudgetStatus, Category, CategoryWithUsage, DashboardSummary, Page,
  TokenResponse, Transaction, TransactionFilters, TransactionInput, TxType, User,
} from '@/types';
import { filenameFromDisposition, saveBlob } from '@/lib/download';

/** Drop empty filter values so they are not sent as query params. */
export function cleanParams<T extends object>(params: T): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v !== undefined && v !== null) out[k] = v as string | number;
  }
  return out;
}

export const usersApi = {
  me: () => api.get<User>('/users/me').then((r) => r.data),
  update: (data: Partial<Pick<User, 'name' | 'email' | 'currency' | 'theme'>>) =>
    api.patch<User>('/users/me', data).then((r) => r.data),
  changePassword: async (current_password: string, new_password: string) => {
    const { data } = await api.post<TokenResponse>('/users/me/password', { current_password, new_password });
    setAccessToken(data.access_token);
    return data.user;
  },
};

export const categoriesApi = {
  list: (type?: TxType) => api.get<CategoryWithUsage[]>('/categories', { params: type ? { type } : {} }).then((r) => r.data),
  create: (data: Pick<Category, 'name' | 'type' | 'color' | 'icon'>) => api.post<Category>('/categories', data).then((r) => r.data),
  update: (id: number, data: Partial<Pick<Category, 'name' | 'color' | 'icon'>>) =>
    api.patch<Category>(`/categories/${id}`, data).then((r) => r.data),
  remove: (id: number, reassignTo?: number) =>
    api.delete(`/categories/${id}`, { params: reassignTo ? { reassign_to: reassignTo } : {} }),
};

export const transactionsApi = {
  list: (filters: TransactionFilters, page: number, pageSize: number) =>
    api
      .get<Page<Transaction>>('/transactions', { params: { ...cleanParams(filters), page, page_size: pageSize } })
      .then((r) => r.data),
  create: (data: TransactionInput) => api.post<Transaction>('/transactions', data).then((r) => r.data),
  update: (id: number, data: Partial<TransactionInput>) => api.patch<Transaction>(`/transactions/${id}`, data).then((r) => r.data),
  remove: (id: number) => api.delete(`/transactions/${id}`),
};

export const budgetsApi = {
  list: (month: string) => api.get<BudgetStatus[]>('/budgets', { params: { month } }).then((r) => r.data),
  create: (data: { category_id: number | null; year: number; month: number; amount: number }) =>
    api.post<BudgetStatus>('/budgets', data).then((r) => r.data),
  update: (id: number, amount: number) => api.patch<BudgetStatus>(`/budgets/${id}`, { amount }).then((r) => r.data),
  remove: (id: number) => api.delete(`/budgets/${id}`),
  copy: (from: string, to: string) => api.post<BudgetStatus[]>('/budgets/copy', null, { params: { from, to } }).then((r) => r.data),
};

export const reportsApi = {
  dashboard: (month: string) => api.get<DashboardSummary>('/dashboard', { params: { month } }).then((r) => r.data),
  analytics: (start_date: string, end_date: string) =>
    api.get<AnalyticsReport>('/analytics', { params: { start_date, end_date } }).then((r) => r.data),
};

async function download(url: string, params: Record<string, string | number>, fallback: string) {
  try {
    const res = await api.get<Blob>(url, { params, responseType: 'blob' });
    saveBlob(res.data, filenameFromDisposition(res.headers['content-disposition'] as string | undefined, fallback));
  } catch (err) {
    // Error bodies arrive as Blobs too; decode them so errorMessage() can read `detail`.
    if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await err.response.data.text());
      } catch {
        /* keep original */
      }
    }
    throw err;
  }
}

export const exportApi = {
  transactions: (filters: TransactionFilters = {}) =>
    download('/export/transactions.csv', cleanParams(filters), 'spendwise-transactions.csv'),
  monthlyReport: (month: string) =>
    download('/export/monthly-report.csv', { month }, `spendwise-report-${month}.csv`),
};
