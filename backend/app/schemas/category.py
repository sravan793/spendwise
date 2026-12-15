from pydantic import BaseModel, Field, field_validator

from app.schemas.common import ORMModel, TransactionType

HEX_COLOR = r"^#[0-9a-fA-F]{6}$"
ICON = r"^[a-z0-9-]{1,40}$"


class CategoryOut(ORMModel):
    id: int
    name: str
    type: TransactionType
    color: str
    icon: str
    is_default: bool


class CategoryWithUsage(CategoryOut):
    transaction_count: int = 0


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    type: TransactionType
    color: str = Field(default="#8b5cf6", pattern=HEX_COLOR)
    icon: str = Field(default="tag", pattern=ICON)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Name cannot be blank")
        return v


class CategoryUpdate(BaseModel):
    """Type is immutable once created, since transactions depend on it."""

    name: str | None = Field(default=None, min_length=1, max_length=50)
    color: str | None = Field(default=None, pattern=HEX_COLOR)
    icon: str | None = Field(default=None, pattern=ICON)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = " ".join(v.split())
        if not v:
            raise ValueError("Name cannot be blank")
        return v
