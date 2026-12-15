from typing import Annotated

from fastapi import Depends, Header
from sqlalchemy.orm import Session

from app.core.exceptions import UnauthorizedError
from app.core.security import TokenError, decode_token
from app.db.session import get_db
from app.models import User

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(db: DbSession, authorization: Annotated[str | None, Header()] = None) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise UnauthorizedError("Not authenticated")
    token = authorization[7:].strip()
    try:
        user_id, version = decode_token(token, "access")
    except TokenError as exc:
        raise UnauthorizedError("Invalid or expired token") from exc
    user = db.get(User, user_id)
    if user is None or user.token_version != version:
        raise UnauthorizedError("Session is no longer valid")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
