import datetime as dt

from pydantic import BaseModel

from app.schemas.budget import BudgetStatus
from app.schemas.transaction import TransactionOut


class MonthPoint(BaseModel):
    month: str  # YYYY-MM
    label: str  # e.g. "Jan 2026"
    income: float
    expense: float
    savings: float


class CategorySlice(BaseModel):
    category_id: int
    name: str
    color: str
    amount: float
    percent: float
    count: int


class DayPoint(BaseModel):
    date: dt.date
    label: str  # weekday short name
    amount: float


class WeeklyAnalysis(BaseModel):
    days: list[DayPoint]
    this_week_total: float
    last_week_total: float
    change_percent: float | None


class DashboardSummary(BaseModel):
    month: str
    total_balance: float
    income: float
    expenses: float
    savings: float
    savings_rate: float | None
    overall_budget: BudgetStatus | None
    budget_alerts: list[BudgetStatus]
    monthly: list[MonthPoint]
    category_breakdown: list[CategorySlice]
    weekly: WeeklyAnalysis
    recent_transactions: list[TransactionOut]


class SavingsPoint(BaseModel):
    month: str
    label: str
    savings: float
    cumulative: float
    savings_rate: float | None


class AnalyticsReport(BaseModel):
    start_date: dt.date
    end_date: dt.date
    total_income: float
    total_expense: float
    net_savings: float
    savings_rate: float | None
    average_monthly_expense: float
    transaction_count: int
    highest_expense_category: CategorySlice | None
    largest_expense: TransactionOut | None
    monthly: list[MonthPoint]
    spending_by_category: list[CategorySlice]
    income_by_category: list[CategorySlice]
    savings_trend: list[SavingsPoint]
