from pydantic import BaseModel, Field

from app.schemas.category import CategoryOut
from app.schemas.common import MoneyIn, MoneyOut, ORMModel


class BudgetCreate(BaseModel):
    category_id: int | None = Field(default=None, gt=0, description="Omit/null for the overall monthly budget")
    year: int = Field(ge=2000, le=2100)
    month: int = Field(ge=1, le=12)
    amount: MoneyIn


class BudgetUpdate(BaseModel):
    amount: MoneyIn


class BudgetOut(ORMModel):
    id: int
    category_id: int | None
    category: CategoryOut | None
    year: int
    month: int
    amount: MoneyOut


class BudgetStatus(BudgetOut):
    spent: float
    remaining: float
    percent_used: float
    status: str  # "ok" | "warning" (>= 80%) | "exceeded" (> 100%)
