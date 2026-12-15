from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.budget import Budget
    from app.models.category import Category
    from app.models.transaction import Transaction

SUPPORTED_CURRENCIES = ("INR", "USD", "EUR", "GBP")
SUPPORTED_THEMES = ("dark", "light")


class User(TimestampMixin, Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("currency IN ('INR', 'USD', 'EUR', 'GBP')", name="currency_supported"),
        CheckConstraint("theme IN ('dark', 'light')", name="theme_supported"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR", server_default="INR")
    theme: Mapped[str] = mapped_column(String(10), nullable=False, default="dark", server_default="dark")
    # Bumped on logout / password change to invalidate all previously issued tokens.
    token_version: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")

    categories: Mapped[list["Category"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
    transactions: Mapped[list["Transaction"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
    budgets: Mapped[list["Budget"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
