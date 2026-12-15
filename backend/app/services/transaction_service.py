import math

from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, NotFoundError
from app.models import Category, Transaction
from app.schemas.transaction import TransactionCreate, TransactionFilters, TransactionUpdate
from app.services.category_service import get_owned_category

SORTS = {
    "date_desc": (Transaction.date.desc(), Transaction.id.desc()),
    "date_asc": (Transaction.date.asc(), Transaction.id.asc()),
    "amount_desc": (Transaction.amount.desc(), Transaction.id.desc()),
    "amount_asc": (Transaction.amount.asc(), Transaction.id.asc()),
}


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def filtered_query(user_id: int, f: TransactionFilters) -> Select:
    if f.start_date and f.end_date and f.start_date > f.end_date:
        raise BadRequestError("start_date must be on or before end_date")
    stmt = select(Transaction).join(Transaction.category).where(Transaction.user_id == user_id)
    if f.type:
        stmt = stmt.where(Transaction.type == f.type)
    if f.category_id:
        stmt = stmt.where(Transaction.category_id == f.category_id)
    if f.start_date:
        stmt = stmt.where(Transaction.date >= f.start_date)
    if f.end_date:
        stmt = stmt.where(Transaction.date <= f.end_date)
    if f.search and f.search.strip():
        pattern = f"%{_escape_like(f.search.strip().lower())}%"
        stmt = stmt.where(
            or_(
                func.lower(Transaction.description).like(pattern, escape="\\"),
                func.lower(Category.name).like(pattern, escape="\\"),
            )
        )
    return stmt.order_by(*SORTS[f.sort])


def list_transactions(
    db: Session, user_id: int, f: TransactionFilters, page: int, page_size: int
) -> dict:
    stmt = filtered_query(user_id, f)
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    items = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).unique().all()
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, math.ceil(total / page_size)),
    }


def get_owned_transaction(db: Session, user_id: int, tx_id: int) -> Transaction:
    tx = db.scalar(select(Transaction).where(Transaction.id == tx_id, Transaction.user_id == user_id))
    if tx is None:
        raise NotFoundError("Transaction not found")
    return tx


def _validate_category(db: Session, user_id: int, category_id: int, type_: str) -> None:
    try:
        cat = get_owned_category(db, user_id, category_id)
    except NotFoundError as exc:
        raise BadRequestError("Category not found") from exc
    if cat.type != type_:
        raise BadRequestError(f"Category '{cat.name}' is for {cat.type}, not {type_}")


def create_transaction(db: Session, user_id: int, data: TransactionCreate) -> Transaction:
    _validate_category(db, user_id, data.category_id, data.type)
    tx = Transaction(user_id=user_id, **data.model_dump())
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx


def update_transaction(db: Session, user_id: int, tx_id: int, data: TransactionUpdate) -> Transaction:
    tx = get_owned_transaction(db, user_id, tx_id)
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    new_type = changes.get("type", tx.type)
    new_cat = changes.get("category_id", tx.category_id)
    if "type" in changes or "category_id" in changes:
        _validate_category(db, user_id, new_cat, new_type)
    for k, v in changes.items():
        setattr(tx, k, v)
    db.commit()
    db.refresh(tx)
    return tx


def delete_transaction(db: Session, user_id: int, tx_id: int) -> None:
    tx = get_owned_transaction(db, user_id, tx_id)
    db.delete(tx)
    db.commit()
