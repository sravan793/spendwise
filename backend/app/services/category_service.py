from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.models import Budget, Category, Transaction
from app.schemas.category import CategoryCreate, CategoryUpdate

DEFAULT_CATEGORIES: list[tuple[str, str, str, str]] = [
    # (name, type, color, lucide icon name)
    ("Food & Dining", "expense", "#f97316", "utensils"),
    ("Groceries", "expense", "#84cc16", "shopping-basket"),
    ("Transport", "expense", "#06b6d4", "bus"),
    ("Rent", "expense", "#a855f7", "home"),
    ("Bills & Utilities", "expense", "#eab308", "receipt"),
    ("Shopping", "expense", "#ec4899", "shopping-bag"),
    ("Entertainment", "expense", "#8b5cf6", "film"),
    ("Health", "expense", "#ef4444", "heart-pulse"),
    ("Education", "expense", "#3b82f6", "graduation-cap"),
    ("Other Expense", "expense", "#71717a", "circle-ellipsis"),
    ("Salary", "income", "#22c55e", "briefcase"),
    ("Freelance", "income", "#14b8a6", "laptop"),
    ("Investments", "income", "#6366f1", "trending-up"),
    ("Gifts", "income", "#f43f5e", "gift"),
    ("Other Income", "income", "#a1a1aa", "wallet"),
]


def seed_default_categories(db: Session, user_id: int) -> None:
    db.add_all(
        Category(user_id=user_id, name=n, type=t, color=c, icon=i, is_default=True)
        for n, t, c, i in DEFAULT_CATEGORIES
    )


def get_owned_category(db: Session, user_id: int, category_id: int) -> Category:
    cat = db.scalar(select(Category).where(Category.id == category_id, Category.user_id == user_id))
    if cat is None:
        raise NotFoundError("Category not found")
    return cat


def list_categories(db: Session, user_id: int, type_: str | None = None) -> list[tuple[Category, int]]:
    counts = (
        select(Transaction.category_id, func.count(Transaction.id).label("n"))
        .where(Transaction.user_id == user_id)
        .group_by(Transaction.category_id)
        .subquery()
    )
    stmt = (
        select(Category, func.coalesce(counts.c.n, 0))
        .outerjoin(counts, counts.c.category_id == Category.id)
        .where(Category.user_id == user_id)
        .order_by(Category.type.desc(), Category.name)
    )
    if type_:
        stmt = stmt.where(Category.type == type_)
    return [(c, int(n)) for c, n in db.execute(stmt).all()]


def _ensure_unique_name(db: Session, user_id: int, name: str, exclude_id: int | None = None) -> None:
    stmt = select(Category.id).where(Category.user_id == user_id, func.lower(Category.name) == name.lower())
    if exclude_id is not None:
        stmt = stmt.where(Category.id != exclude_id)
    if db.scalar(stmt) is not None:
        raise ConflictError(f"You already have a category named '{name}'")


def create_category(db: Session, user_id: int, data: CategoryCreate) -> Category:
    _ensure_unique_name(db, user_id, data.name)
    cat = Category(user_id=user_id, **data.model_dump())
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


def update_category(db: Session, user_id: int, category_id: int, data: CategoryUpdate) -> Category:
    cat = get_owned_category(db, user_id, category_id)
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    if "name" in changes:
        _ensure_unique_name(db, user_id, changes["name"], exclude_id=cat.id)
    for k, v in changes.items():
        setattr(cat, k, v)
    db.commit()
    db.refresh(cat)
    return cat


def delete_category(db: Session, user_id: int, category_id: int, reassign_to: int | None) -> None:
    cat = get_owned_category(db, user_id, category_id)
    in_use = db.scalar(
        select(func.count(Transaction.id)).where(
            Transaction.user_id == user_id, Transaction.category_id == cat.id
        )
    ) or 0
    if in_use:
        if reassign_to is None:
            raise ConflictError(
                f"This category has {in_use} transaction(s). Pass reassign_to to move them first."
            )
        target = get_owned_category(db, user_id, reassign_to)
        if target.id == cat.id:
            raise BadRequestError("Cannot reassign transactions to the category being deleted")
        if target.type != cat.type:
            raise BadRequestError("Transactions can only be moved to a category of the same type")
        db.execute(
            update(Transaction)
            .where(Transaction.user_id == user_id, Transaction.category_id == cat.id)
            .values(category_id=target.id)
        )
    # Budgets on this category are removed with it (FK ON DELETE CASCADE); delete explicitly
    # as well so SQLite test databases without FK enforcement behave the same.
    db.execute(Budget.__table__.delete().where(Budget.category_id == cat.id, Budget.user_id == user_id))
    db.delete(cat)
    db.commit()
