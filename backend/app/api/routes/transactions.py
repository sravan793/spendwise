import datetime as dt
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.common import Page
from app.schemas.transaction import (
    SortOption,
    TransactionCreate,
    TransactionFilters,
    TransactionOut,
    TransactionUpdate,
)
from app.services import transaction_service

router = APIRouter(prefix="/transactions", tags=["transactions"])


def transaction_filters(
    search: Annotated[str | None, Query(max_length=100)] = None,
    type: Literal["income", "expense"] | None = None,
    category_id: Annotated[int | None, Query(gt=0)] = None,
    start_date: dt.date | None = None,
    end_date: dt.date | None = None,
    sort: SortOption = "date_desc",
) -> TransactionFilters:
    return TransactionFilters(
        search=search, type=type, category_id=category_id,
        start_date=start_date, end_date=end_date, sort=sort,
    )


Filters = Annotated[TransactionFilters, Depends(transaction_filters)]


@router.get("", response_model=Page[TransactionOut])
def list_transactions(
    user: CurrentUser,
    db: DbSession,
    filters: Filters,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return transaction_service.list_transactions(db, user.id, filters, page, page_size)


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(data: TransactionCreate, user: CurrentUser, db: DbSession):
    return transaction_service.create_transaction(db, user.id, data)


@router.get("/{tx_id}", response_model=TransactionOut)
def get_transaction(tx_id: int, user: CurrentUser, db: DbSession):
    return transaction_service.get_owned_transaction(db, user.id, tx_id)


@router.patch("/{tx_id}", response_model=TransactionOut)
def update_transaction(tx_id: int, data: TransactionUpdate, user: CurrentUser, db: DbSession):
    return transaction_service.update_transaction(db, user.id, tx_id, data)


@router.delete("/{tx_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(tx_id: int, user: CurrentUser, db: DbSession) -> Response:
    transaction_service.delete_transaction(db, user.id, tx_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
