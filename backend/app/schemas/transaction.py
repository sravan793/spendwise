import datetime as dt
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.category import CategoryOut
from app.schemas.common import MoneyIn, MoneyOut, ORMModel, TransactionType

SortOption = Literal["date_desc", "date_asc", "amount_desc", "amount_asc"]


def _check_date(v: dt.date | None) -> dt.date | None:
    if v is not None and not (dt.date(2000, 1, 1) <= v <= dt.date(2100, 12, 31)):
        raise ValueError("Date must be between 2000-01-01 and 2100-12-31")
    return v


class TransactionOut(ORMModel):
    id: int
    type: TransactionType
    amount: MoneyOut
    description: str
    date: dt.date
    category: CategoryOut
    created_at: dt.datetime
    updated_at: dt.datetime


class TransactionCreate(BaseModel):
    type: TransactionType
    category_id: int = Field(gt=0)
    amount: MoneyIn
    description: str = Field(default="", max_length=255)
    date: dt.date

    @field_validator("date")
    @classmethod
    def check_date(cls, v: dt.date | None) -> dt.date | None:
        return _check_date(v)

    @field_validator("description")
    @classmethod
    def strip_desc(cls, v: str) -> str:
        return v.strip()


class TransactionUpdate(BaseModel):
    type: TransactionType | None = None
    category_id: int | None = Field(default=None, gt=0)
    amount: MoneyIn | None = None
    description: str | None = Field(default=None, max_length=255)
    date: dt.date | None = None

    @field_validator("date")
    @classmethod
    def check_date(cls, v: dt.date | None) -> dt.date | None:
        return _check_date(v)

    @field_validator("description")
    @classmethod
    def strip_desc(cls, v: str | None) -> str | None:
        return v.strip() if v is not None else v


class TransactionFilters(BaseModel):
    search: str | None = Field(default=None, max_length=100)
    type: TransactionType | None = None
    category_id: int | None = None
    start_date: dt.date | None = None
    end_date: dt.date | None = None
    sort: SortOption = "date_desc"
