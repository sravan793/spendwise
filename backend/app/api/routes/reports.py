import datetime as dt
from collections.abc import Iterator
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import sessionmaker

from app.api.deps import CurrentUser, DbSession
from app.api.routes.transactions import Filters
from app.db.session import get_session_factory
from app.schemas.reports import AnalyticsReport, DashboardSummary
from app.services import export_service, report_service
from app.services.transaction_service import filtered_query
from app.services.periods import month_key, parse_month, shift_month

router = APIRouter(tags=["reports"])

MonthParam = Annotated[str | None, Query(description="YYYY-MM, defaults to the current month")]
SessionFactory = Annotated[sessionmaker, Depends(get_session_factory)]


@router.get("/dashboard", response_model=DashboardSummary)
def dashboard(user: CurrentUser, db: DbSession, month: MonthParam = None):
    year, m = parse_month(month)
    return report_service.dashboard(db, user.id, year, m)


@router.get("/analytics", response_model=AnalyticsReport)
def analytics(
    user: CurrentUser,
    db: DbSession,
    start_date: dt.date | None = None,
    end_date: dt.date | None = None,
):
    """Defaults to the last 6 months (including the current one)."""
    today = dt.date.today()
    end = end_date or today
    if start_date is None:
        y, m = shift_month(end.year, end.month, -5)
        start_date = dt.date(y, m, 1)
    return report_service.analytics(db, user.id, start_date, end)


def _stream(factory: sessionmaker, producer) -> Iterator[str]:
    # The request-scoped session is closed before a streamed body is sent,
    # so the stream opens (and closes) its own session.
    with factory() as session:
        yield "\ufeff"  # UTF-8 BOM so Excel detects the encoding (₹, €, £)
        yield from producer(session)


def _csv_response(body: Iterator[str], filename: str) -> StreamingResponse:
    return StreamingResponse(
        body,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/transactions.csv", response_class=StreamingResponse)
def export_transactions(user: CurrentUser, filters: Filters, factory: SessionFactory):
    """All transactions, or only those matching the same filters as GET /transactions."""
    # Validate filters eagerly so a bad range returns 400 instead of a broken stream.
    filtered_query(user.id, filters)
    user_id = user.id
    is_filtered = any(
        v is not None for v in (filters.search, filters.type, filters.category_id, filters.start_date, filters.end_date)
    )
    name = f"spendwise-transactions{'-filtered' if is_filtered else ''}-{dt.date.today().isoformat()}.csv"
    return _csv_response(
        _stream(factory, lambda s: export_service.stream_transactions(s, user_id, filters)), name
    )


@router.get("/export/monthly-report.csv", response_class=StreamingResponse)
def export_monthly_report(user: CurrentUser, factory: SessionFactory, month: MonthParam = None):
    year, m = parse_month(month)
    user_id, currency = user.id, user.currency
    return _csv_response(
        _stream(factory, lambda s: export_service.stream_monthly_report(s, user_id, year, m, currency)),
        f"spendwise-report-{month_key(year, m)}.csv",
    )
