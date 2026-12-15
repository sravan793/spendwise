from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, UnauthorizedError
from app.core.security import hash_password, verify_password
from app.models import User
from app.schemas.user import PasswordChange, UserCreate, UserUpdate
from app.services.category_service import seed_default_categories

# Used to keep login timing similar whether or not the email exists.
_DUMMY_HASH = hash_password("dummy-password-for-timing-1")


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == email.lower()))


def register_user(db: Session, data: UserCreate) -> User:
    if get_user_by_email(db, data.email):
        raise ConflictError("An account with this email already exists")
    user = User(name=data.name, email=data.email, hashed_password=hash_password(data.password))
    db.add(user)
    db.flush()
    seed_default_categories(db, user.id)
    db.commit()
    db.refresh(user)
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    user = get_user_by_email(db, email)
    if user is None:
        verify_password(password, _DUMMY_HASH)
        raise UnauthorizedError("Incorrect email or password")
    if not verify_password(password, user.hashed_password):
        raise UnauthorizedError("Incorrect email or password")
    return user


def revoke_tokens(db: Session, user: User) -> None:
    """Invalidate every access/refresh token issued so far for this user."""
    user.token_version += 1
    db.commit()


def update_profile(db: Session, user: User, data: UserUpdate) -> User:
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    if "email" in changes and changes["email"] != user.email:
        existing = get_user_by_email(db, changes["email"])
        if existing and existing.id != user.id:
            raise ConflictError("An account with this email already exists")
    for key, value in changes.items():
        setattr(user, key, value)
    db.commit()
    db.refresh(user)
    return user


def change_password(db: Session, user: User, data: PasswordChange) -> User:
    if not verify_password(data.current_password, user.hashed_password):
        raise BadRequestError("Current password is incorrect")
    if data.current_password == data.new_password:
        raise BadRequestError("New password must be different from the current password")
    user.hashed_password = hash_password(data.new_password)
    user.token_version += 1  # sign out other sessions
    db.commit()
    db.refresh(user)
    return user
