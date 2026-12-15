"""Shared SQL aggregations used by budgets, the dashboard, analytics and exports."""
import datetime as dt
from decimal import Decimal

from sqlalchemy import case, extract, func, select
from sqlalchemy.orm import Session

from app.models import Category, Transaction
from app.services.money import to_decimal


def totals(db: Session, user_id: int, start: dt.date | None = None, end: dt.date | None = None) -> tuple[Decimal, Decimal, int]:
    """(income, expense, count) for the user in an optional inclusive date range."""
    stmt = select(
        func.coalesce(func.sum(case((Transaction.type == "income", Transaction.amount), else_=0)), 0),
        func.coalesce(func.sum(case((Transaction.type == "expense", Transaction.amount), else_=0)), 0),
        func.count(Transaction.id),
    ).where(Transaction.user_id == user_id)
    if start:
        stmt = stmt.where(Transaction.date >= start)
    if end:
        stmt = stmt.where(Transaction.date <= end)
    inc, exp, n = db.execute(stmt).one()
    return to_decimal(inc), to_decimal(exp), int(n)


def monthly_totals(db: Session, user_id: int, start: dt.date, end: dt.date) -> dict[tuple[int, int], dict[str, Decimal]]:
    y = extract("year", Transaction.date)
    m = extract("month", Transaction.date)
    stmt = (
        select(y, m, Transaction.type, func.sum(Transaction.amount))
        .where(Transaction.user_id == user_id, Transaction.date >= start, Transaction.date <= end)
        .group_by(y, m, Transaction.type)
    )
    out: dict[tuple[int, int], dict[str, Decimal]] = {}
    for year, month, type_, amount in db.execute(stmt).all():
        bucket = out.setdefault((int(year), int(month)), {"income": Decimal(0), "expense": Decimal(0)})
        bucket[type_] = to_decimal(amount)
    return out


def category_totals(
    db: Session, user_id: int, type_: str, start: dt.date | None, end: dt.date | None
) -> list[tuple[Category, Decimal, int]]:
    stmt = (
        select(Category, func.sum(Transaction.amount).label("total"), func.count(Transaction.id))
        .join(Transaction, Transaction.category_id == Category.id)
        .where(Transaction.user_id == user_id, Transaction.type == type_)
        .group_by(Category.id)
        .order_by(func.sum(Transaction.amount).desc())
    )
    if start:
        stmt = stmt.where(Transaction.date >= start)
    if end:
        stmt = stmt.where(Transaction.date <= end)
    return [(c, to_decimal(t), int(n)) for c, t, n in db.execute(stmt).all()]


def daily_expenses(db: Session, user_id: int, start: dt.date, end: dt.date) -> dict[dt.date, Decimal]:
    stmt = (
        select(Transaction.date, func.sum(Transaction.amount))
        .where(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.date >= start,
            Transaction.date <= end,
        )
        .group_by(Transaction.date)
    )
    return {d: to_decimal(a) for d, a in db.execute(stmt).all()}


def expense_spent(
    db: Session, user_id: int, start: dt.date, end: dt.date, category_id: int | None = None
) -> Decimal:
    stmt = select(func.coalesce(func.sum(Transaction.amount), 0)).where(
        Transaction.user_id == user_id,
        Transaction.type == "expense",
        Transaction.date >= start,
        Transaction.date <= end,
    )
    if category_id is not None:
        stmt = stmt.where(Transaction.category_id == category_id)
    return to_decimal(db.scalar(stmt))
