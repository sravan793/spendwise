from decimal import Decimal
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer

TransactionType = Literal["income", "expense"]
Currency = Literal["INR", "USD", "EUR", "GBP"]
Theme = Literal["dark", "light"]

# Money arrives as a number or numeric string, is validated as Decimal (positive, 2 dp)
# and is serialized to JSON as a plain number for the frontend.
MoneyIn = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=2)]
MoneyOut = Annotated[Decimal, PlainSerializer(lambda v: float(v), return_type=float, when_used="json")]

T = TypeVar("T")


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    pages: int
