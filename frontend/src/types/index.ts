export type TxType = 'income' | 'expense';
export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP';
export type Theme = 'dark' | 'light';

export interface User {
  id: number;
  name: string;
  email: string;
  currency: Currency;
  theme: Theme;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface Category {
  id: number;
  name: string;
  type: TxType;
  color: string;
  icon: string;
  is_default: boolean;
}

export interface CategoryWithUsage extends Category {
  transaction_count: number;
}

export interface Transaction {
  id: number;
  type: TxType;
  amount: number;
  description: string;
  date: string;
  category: Category;
  created_at: string;
  updated_at: string;
}

export interface TransactionInput {
  type: TxType;
  category_id: number;
  amount: number;
  description: string;
  date: string;
}

export type SortOption = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export interface TransactionFilters {
  search?: string;
  type?: TxType | '';
  category_id?: number | '';
  start_date?: string;
  end_date?: string;
  sort?: SortOption;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export type BudgetState = 'ok' | 'warning' | 'exceeded';

export interface BudgetStatus {
  id: number;
  category_id: number | null;
  category: Category | null;
  year: number;
  month: number;
  amount: number;
  spent: number;
  remaining: number;
  percent_used: number;
  status: BudgetState;
}

export interface MonthPoint {
  month: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
}

export interface CategorySlice {
  category_id: number;
  name: string;
  color: string;
  amount: number;
  percent: number;
  count: number;
}

export interface DayPoint {
  date: string;
  label: string;
  amount: number;
}

export interface DashboardSummary {
  month: string;
  total_balance: number;
  income: number;
  expenses: number;
  savings: number;
  savings_rate: number | null;
  overall_budget: BudgetStatus | null;
  budget_alerts: BudgetStatus[];
  monthly: MonthPoint[];
  category_breakdown: CategorySlice[];
  weekly: {
    days: DayPoint[];
    this_week_total: number;
    last_week_total: number;
    change_percent: number | null;
  };
  recent_transactions: Transaction[];
}

export interface SavingsPoint {
  month: string;
  label: string;
  savings: number;
  cumulative: number;
  savings_rate: number | null;
}

export interface AnalyticsReport {
  start_date: string;
  end_date: string;
  total_income: number;
  total_expense: number;
  net_savings: number;
  savings_rate: number | null;
  average_monthly_expense: number;
  transaction_count: number;
  highest_expense_category: CategorySlice | null;
  largest_expense: Transaction | null;
  monthly: MonthPoint[];
  spending_by_category: CategorySlice[];
  income_by_category: CategorySlice[];
  savings_trend: SavingsPoint[];
}
