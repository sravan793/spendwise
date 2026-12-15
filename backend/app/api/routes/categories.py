from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.category import CategoryCreate, CategoryOut, CategoryUpdate, CategoryWithUsage
from app.services import category_service

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryWithUsage])
def list_categories(
    user: CurrentUser, db: DbSession, type: Literal["income", "expense"] | None = None
) -> list[CategoryWithUsage]:
    rows = category_service.list_categories(db, user.id, type)
    return [
        CategoryWithUsage(**CategoryOut.model_validate(c).model_dump(), transaction_count=n) for c, n in rows
    ]


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(data: CategoryCreate, user: CurrentUser, db: DbSession):
    return category_service.create_category(db, user.id, data)


@router.get("/{category_id}", response_model=CategoryOut)
def get_category(category_id: int, user: CurrentUser, db: DbSession):
    return category_service.get_owned_category(db, user.id, category_id)


@router.patch("/{category_id}", response_model=CategoryOut)
def update_category(category_id: int, data: CategoryUpdate, user: CurrentUser, db: DbSession):
    return category_service.update_category(db, user.id, category_id, data)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: int,
    user: CurrentUser,
    db: DbSession,
    reassign_to: Annotated[int | None, Query(gt=0, description="Move existing transactions here first")] = None,
) -> Response:
    category_service.delete_category(db, user.id, category_id, reassign_to)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
