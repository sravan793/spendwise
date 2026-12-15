"""Dashboard and analytics computations. Everything is derived from the database."""
import datetime as dt
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError
from app.models import Transaction
from app.schemas.reports import (
    AnalyticsReport,
    CategorySlice,
    DashboardSummary,
    DayPoint,
    MonthPoint,
    SavingsPoint,
    WeeklyAnalysis,
)
from app.schemas.transaction import TransactionOut
from app.services import aggregates
from app.services.budget_service import budget_status, list_budgets, overall_budget
from app.services.money import percent, to_float
from app.services.periods import month_bounds, month_key, month_label, months_between, shift_month


def _month_points(db: Session, user_id: int, months: list[tuple[int, int]]) -> list[MonthPoint]:
    if not months:
        return []
    start, _ = month_bounds(*months[0])
    _, end = month_bounds(*months[-1])
    data = aggregates.monthly_totals(db, user_id, start, end)
    points = []
    for y, m in months:
        b = data.get((y, m), {"income": Decimal(0), "expense": Decimal(0)})
        points.append(
            MonthPoint(
                month=month_key(y, m),
                label=month_label(y, m),
                income=to_float(b["income"]),
                expense=to_float(b["expense"]),
                savings=to_float(b["income"] - b["expense"]),
            )
        )
    return points


def _slices(rows) -> list[CategorySlice]:
    total = sum((amt for _, amt, _ in rows), Decimal(0))
    return [
        CategorySlice(
            category_id=c.id,
            name=c.name,
            color=c.color,
            amount=to_float(amt),
            percent=percent(amt, total) or 0.0,
            count=n,
        )
        for c, amt, n in rows
    ]


def _weekly(db: Session, user_id: int, anchor: dt.date) -> WeeklyAnalysis:
    start = anchor - dt.timedelta(days=13)
    daily = aggregates.daily_expenses(db, user_id, start, anchor)
    days = [anchor - dt.timedelta(days=i) for i in range(6, -1, -1)]
    prev = [anchor - dt.timedelta(days=i) for i in range(13, 6, -1)]
    this_total = sum((daily.get(d, Decimal(0)) for d in days), Decimal(0))
    last_total = sum((daily.get(d, Decimal(0)) for d in prev), Decimal(0))
    change = percent(this_total - last_total, last_total)
    return WeeklyAnalysis(
        days=[DayPoint(date=d, label=d.strftime("%a"), amount=to_float(daily.get(d, 0))) for d in days],
        this_week_total=to_float(this_total),
        last_week_total=to_float(last_total),
        change_percent=change,
    )


def dashboard(db: Session, user_id: int, year: int, month: int, today: dt.date | None = None) -> DashboardSummary:
    today = today or dt.date.today()
    start, end = month_bounds(year, month)

    all_inc, all_exp, _ = aggregates.totals(db, user_id)
    inc, exp, _ = aggregates.totals(db, user_id, start, end)

    months = [shift_month(year, month, -i) for i in range(11, -1, -1)]
    monthly = _month_points(db, user_id, months)

    breakdown = _slices(aggregates.category_totals(db, user_id, "expense", start, end))

    anchor = today if start <= today <= end else end
    weekly = _weekly(db, user_id, anchor)

    overall = overall_budget(db, user_id, year, month)
    statuses = list_budgets(db, user_id, year, month)
    alerts = [s for s in statuses if s.status != "ok"]

    recent = db.scalars(
        select(Transaction)
        .where(Transaction.user_id == user_id)
        .order_by(Transaction.date.desc(), Transaction.id.desc())
        .limit(6)
    ).unique().all()

    return DashboardSummary(
        month=month_key(year, month),
        total_balance=to_float(all_inc - all_exp),
        income=to_float(inc),
        expenses=to_float(exp),
        savings=to_float(inc - exp),
        savings_rate=percent(inc - exp, inc),
        overall_budget=budget_status(db, overall) if overall else None,
        budget_alerts=alerts,
        monthly=monthly,
        category_breakdown=breakdown,
        weekly=weekly,
        recent_transactions=[TransactionOut.model_validate(t) for t in recent],
    )


def analytics(db: Session, user_id: int, start: dt.date, end: dt.date) -> AnalyticsReport:
    if start > end:
        raise BadRequestError("start_date must be on or before end_date")
    if (end - start).days > 366 * 5:
        raise BadRequestError("Date range cannot exceed 5 years")

    inc, exp, count = aggregates.totals(db, user_id, start, end)
    months = months_between(start, end)

    # Monthly points respect the exact range (partial first/last months).
    data = aggregates.monthly_totals(db, user_id, start, end)
    monthly: list[MonthPoint] = []
    savings_trend: list[SavingsPoint] = []
    cumulative = Decimal(0)
    for y, m in months:
        b = data.get((y, m), {"income": Decimal(0), "expense": Decimal(0)})
        sav = b["income"] - b["expense"]
        cumulative += sav
        monthly.append(
            MonthPoint(
                month=month_key(y, m), label=month_label(y, m),
                income=to_float(b["income"]), expense=to_float(b["expense"]), savings=to_float(sav),
            )
        )
        savings_trend.append(
            SavingsPoint(
                month=month_key(y, m), label=month_label(y, m), savings=to_float(sav),
                cumulative=to_float(cumulative), savings_rate=percent(sav, b["income"]),
            )
        )

    spending = _slices(aggregates.category_totals(db, user_id, "expense", start, end))
    income = _slices(aggregates.category_totals(db, user_id, "income", start, end))

    largest = db.scalars(
        select(Transaction)
        .where(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.date >= start,
            Transaction.date <= end,
        )
        .order_by(Transaction.amount.desc(), Transaction.date.desc())
        .limit(1)
    ).unique().first()

    return AnalyticsReport(
        start_date=start,
        end_date=end,
        total_income=to_float(inc),
        total_expense=to_float(exp),
        net_savings=to_float(inc - exp),
        savings_rate=percent(inc - exp, inc),
        average_monthly_expense=to_float(exp / len(months)) if months else 0.0,
        transaction_count=count,
        highest_expense_category=spending[0] if spending else None,
        largest_expense=TransactionOut.model_validate(largest) if largest else None,
        monthly=monthly,
        spending_by_category=spending,
        income_by_category=income,
        savings_trend=savings_trend,
    )
