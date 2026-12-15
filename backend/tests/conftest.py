"""Test setup.

Uses TEST_DATABASE_URL when set (e.g. a throwaway PostgreSQL database), otherwise an
in-memory SQLite database. Production always runs on PostgreSQL.
"""
import os

os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key-that-is-long-enough-for-hs256")
os.environ.setdefault("CORS_ORIGINS", "http://localhost:5173")
TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "sqlite+pysqlite:///:memory:")
os.environ["DATABASE_URL"] = TEST_DATABASE_URL

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, event  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import get_db, get_session_factory  # noqa: E402
from app.main import app  # noqa: E402

DB_URL = get_settings().database_url
IS_SQLITE = DB_URL.startswith("sqlite")


@pytest.fixture(scope="session")
def engine():
    if IS_SQLITE:
        eng = create_engine(DB_URL, connect_args={"check_same_thread": False}, poolclass=StaticPool)

        @event.listens_for(eng, "connect")
        def _fk_on(dbapi_conn, _):  # enforce ON DELETE CASCADE like Postgres
            dbapi_conn.execute("PRAGMA foreign_keys=ON")
    else:
        eng = create_engine(DB_URL)
    Base.metadata.drop_all(eng)
    Base.metadata.create_all(eng)
    yield eng
    Base.metadata.drop_all(eng)
    eng.dispose()


@pytest.fixture()
def session_factory(engine):
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    yield factory
    with engine.begin() as conn:
        for table in reversed(Base.metadata.sorted_tables):
            conn.execute(table.delete())


@pytest.fixture()
def db(session_factory):
    with session_factory() as s:
        yield s


@pytest.fixture()
def client(session_factory):
    def _get_db():
        s = session_factory()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _get_db
    app.dependency_overrides[get_session_factory] = lambda: session_factory
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def register(client: TestClient, email: str = "alice@example.com", name: str = "Alice", password: str = "Secret123"):
    r = client.post("/api/auth/register", json={"name": name, "email": email, "password": password})
    assert r.status_code == 201, r.text
    return r.json()


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def alice(client):
    data = register(client)
    return {"headers": auth_headers(data["access_token"]), "user": data["user"]}


@pytest.fixture()
def make_user(client):
    """Return a fresh TestClient (own cookie jar) + headers for an additional user."""
    clients = []

    def _make(email: str, name: str = "User"):
        c = TestClient(app)
        clients.append(c)
        data = register(c, email=email, name=name)
        return c, auth_headers(data["access_token"])

    yield _make
    for c in clients:
        c.close()


def category_id(client: TestClient, headers: dict, name: str) -> int:
    cats = client.get("/api/categories", headers=headers).json()
    return next(c["id"] for c in cats if c["name"] == name)


def add_tx(client, headers, *, type="expense", category="Food & Dining", amount="100.00", date="2026-03-10", description=""):
    r = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "type": type,
            "category_id": category_id(client, headers, category),
            "amount": amount,
            "date": date,
            "description": description,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()
