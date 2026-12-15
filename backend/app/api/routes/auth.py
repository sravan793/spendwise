from typing import Annotated

from fastapi import APIRouter, Cookie, Response, status

from app.api.deps import DbSession
from app.core.config import get_settings
from app.core.exceptions import UnauthorizedError
from app.core.security import TokenError, create_access_token, create_refresh_token, decode_token
from app.models import User
from app.schemas.auth import LoginRequest, TokenResponse
from app.schemas.user import UserCreate, UserOut
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])
REFRESH_COOKIE_PATH = "/api/auth"


def _set_refresh_cookie(response: Response, user: User) -> None:
    s = get_settings()
    response.set_cookie(
        key=s.refresh_cookie_name,
        value=create_refresh_token(user.id, user.token_version),
        max_age=s.refresh_token_expire_days * 86400,
        httponly=True,
        secure=s.cookie_secure,
        samesite=s.cookie_samesite,
        path=REFRESH_COOKIE_PATH,
    )


def _clear_refresh_cookie(response: Response) -> None:
    s = get_settings()
    response.delete_cookie(
        key=s.refresh_cookie_name, path=REFRESH_COOKIE_PATH,
        secure=s.cookie_secure, httponly=True, samesite=s.cookie_samesite,
    )


def issue_tokens(response: Response, user: User) -> TokenResponse:
    _set_refresh_cookie(response, user)
    s = get_settings()
    return TokenResponse(
        access_token=create_access_token(user.id, user.token_version),
        expires_in=s.access_token_expire_minutes * 60,
        user=UserOut.model_validate(user),
    )


RefreshCookie = Annotated[str | None, Cookie(alias=get_settings().refresh_cookie_name)]


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(data: UserCreate, response: Response, db: DbSession) -> TokenResponse:
    user = auth_service.register_user(db, data)
    return issue_tokens(response, user)


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, response: Response, db: DbSession) -> TokenResponse:
    user = auth_service.authenticate(db, data.email, data.password)
    return issue_tokens(response, user)


@router.post("/refresh", response_model=TokenResponse)
def refresh(response: Response, db: DbSession, refresh_token: RefreshCookie = None) -> TokenResponse:
    """Exchange the httpOnly refresh cookie for a new access token (and a rotated cookie)."""
    if not refresh_token:
        raise UnauthorizedError("No refresh token")
    try:
        user_id, version = decode_token(refresh_token, "refresh")
    except TokenError as exc:
        raise UnauthorizedError("Invalid or expired refresh token") from exc
    user = db.get(User, user_id)
    if user is None or user.token_version != version:
        raise UnauthorizedError("Session is no longer valid")
    return issue_tokens(response, user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, db: DbSession, refresh_token: RefreshCookie = None) -> Response:
    """Revoke every token for the user (all devices) and clear the cookie. Always succeeds."""
    if refresh_token:
        try:
            user_id, version = decode_token(refresh_token, "refresh")
            user = db.get(User, user_id)
            if user is not None and user.token_version == version:
                auth_service.revoke_tokens(db, user)
        except TokenError:
            pass
    response.status_code = status.HTTP_204_NO_CONTENT
    _clear_refresh_cookie(response)
    return response
