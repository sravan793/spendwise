from fastapi import APIRouter, Response

from app.api.deps import CurrentUser, DbSession
from app.api.routes.auth import issue_tokens
from app.schemas.auth import TokenResponse
from app.schemas.user import PasswordChange, UserOut, UserUpdate
from app.services import auth_service

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user)


@router.patch("/me", response_model=UserOut)
def update_me(data: UserUpdate, user: CurrentUser, db: DbSession) -> UserOut:
    return UserOut.model_validate(auth_service.update_profile(db, user, data))


@router.post("/me/password", response_model=TokenResponse)
def change_password(data: PasswordChange, response: Response, user: CurrentUser, db: DbSession) -> TokenResponse:
    """Changes the password, signs out other sessions and returns fresh tokens for this one."""
    user = auth_service.change_password(db, user, data)
    return issue_tokens(response, user)
