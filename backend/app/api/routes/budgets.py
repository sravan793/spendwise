from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.budget import BudgetCreate, BudgetStatus, BudgetUpdate
from app.services import budget_service
from app.services.periods import parse_month

router = APIRouter(prefix="/budgets", tags=["budgets"])

MonthParam = Annotated[str | None, Query(description="YYYY-MM, defaults to the current month")]


@router.get("", response_model=list[BudgetStatus])
def list_budgets(user: CurrentUser, db: DbSession, month: MonthParam = None):
    year, m = parse_month(month)
    return budget_service.list_budgets(db, user.id, year, m)


@router.post("", response_model=BudgetStatus, status_code=status.HTTP_201_CREATED)
def create_budget(data: BudgetCreate, user: CurrentUser, db: DbSession):
    return budget_service.budget_status(db, budget_service.create_budget(db, user.id, data))


@router.post("/copy", response_model=list[BudgetStatus])
def copy_budgets(
    user: CurrentUser,
    db: DbSession,
    from_month: Annotated[str, Query(alias="from")],
    to_month: Annotated[str, Query(alias="to")],
):
    """Copy every budget from one month to another, skipping ones that already exist."""
    fy, fm = parse_month(from_month)
    ty, tm = parse_month(to_month)
    budget_service.copy_budgets(db, user.id, (fy, fm), (ty, tm))
    return budget_service.list_budgets(db, user.id, ty, tm)


@router.patch("/{budget_id}", response_model=BudgetStatus)
def update_budget(budget_id: int, data: BudgetUpdate, user: CurrentUser, db: DbSession):
    return budget_service.budget_status(db, budget_service.update_budget(db, user.id, budget_id, data))


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget(budget_id: int, user: CurrentUser, db: DbSession) -> Response:
    budget_service.delete_budget(db, user.id, budget_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
