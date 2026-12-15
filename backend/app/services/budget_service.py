from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.models import Budget
from app.schemas.budget import BudgetCreate, BudgetOut, BudgetStatus, BudgetUpdate
from app.services.aggregates import expense_spent
from app.services.category_service import get_owned_category
from app.services.money import to_decimal, to_float
from app.services.periods import month_bounds

WARNING_THRESHOLD = 80.0


def budget_status(db: Session, budget: Budget) -> BudgetStatus:
    start, end = month_bounds(budget.year, budget.month)
    spent = expense_spent(db, budget.user_id, start, end, budget.category_id)
    limit = to_decimal(budget.amount)
    pct = float(spent / limit * 100) if limit > 0 else 0.0
    status = "exceeded" if pct > 100 else "warning" if pct >= WARNING_THRESHOLD else "ok"
    base = BudgetOut.model_validate(budget).model_dump()
    return BudgetStatus(
        **base,
        spent=to_float(spent),
        remaining=to_float(limit - spent),
        percent_used=round(pct, 1),
        status=status,
    )


def get_owned_budget(db: Session, user_id: int, budget_id: int) -> Budget:
    b = db.scalar(select(Budget).where(Budget.id == budget_id, Budget.user_id == user_id))
    if b is None:
        raise NotFoundError("Budget not found")
    return b


def list_budgets(db: Session, user_id: int, year: int, month: int) -> list[BudgetStatus]:
    budgets = db.scalars(
        select(Budget)
        .where(Budget.user_id == user_id, Budget.year == year, Budget.month == month)
        .order_by(Budget.category_id.is_not(None), Budget.id)
    ).unique().all()
    return [budget_status(db, b) for b in budgets]


def overall_budget(db: Session, user_id: int, year: int, month: int) -> Budget | None:
    return db.scalar(
        select(Budget).where(
            Budget.user_id == user_id,
            Budget.year == year,
            Budget.month == month,
            Budget.category_id.is_(None),
        )
    )


def create_budget(db: Session, user_id: int, data: BudgetCreate) -> Budget:
    if data.category_id is not None:
        try:
            cat = get_owned_category(db, user_id, data.category_id)
        except NotFoundError as exc:
            raise BadRequestError("Category not found") from exc
        if cat.type != "expense":
            raise BadRequestError("Budgets can only be set on expense categories")
    stmt = select(Budget.id).where(
        Budget.user_id == user_id, Budget.year == data.year, Budget.month == data.month
    )
    stmt = stmt.where(
        Budget.category_id.is_(None) if data.category_id is None else Budget.category_id == data.category_id
    )
    if db.scalar(stmt) is not None:
        raise ConflictError("A budget for this category and month already exists")
    b = Budget(user_id=user_id, **data.model_dump())
    db.add(b)
    db.commit()
    db.refresh(b)
    return b


def update_budget(db: Session, user_id: int, budget_id: int, data: BudgetUpdate) -> Budget:
    b = get_owned_budget(db, user_id, budget_id)
    b.amount = data.amount
    db.commit()
    db.refresh(b)
    return b


def delete_budget(db: Session, user_id: int, budget_id: int) -> None:
    b = get_owned_budget(db, user_id, budget_id)
    db.delete(b)
    db.commit()


def copy_budgets(db: Session, user_id: int, src: tuple[int, int], dst: tuple[int, int]) -> int:
    if src == dst:
        raise BadRequestError("Source and target months must differ")
    existing = {
        b.category_id
        for b in db.scalars(
            select(Budget).where(Budget.user_id == user_id, Budget.year == dst[0], Budget.month == dst[1])
        ).unique()
    }
    created = 0
    for b in db.scalars(
        select(Budget).where(Budget.user_id == user_id, Budget.year == src[0], Budget.month == src[1])
    ).unique():
        if b.category_id in existing:
            continue
        db.add(Budget(user_id=user_id, category_id=b.category_id, year=dst[0], month=dst[1], amount=b.amount))
        created += 1
    db.commit()
    return created
