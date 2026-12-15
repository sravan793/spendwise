"""CSV exports, streamed row by row."""
import csv
import io
from collections.abc import Iterator

from sqlalchemy.orm import Session

from app.schemas.transaction import TransactionFilters
from app.services import aggregates
from app.services.money import to_float
from app.services.periods import month_bounds, month_key
from app.services.transaction_service import filtered_query

TX_HEADER = ["id", "date", "type", "category", "description", "amount"]


def _row(values: list) -> str:
    buf = io.StringIO()
    csv.writer(buf).writerow([_safe(v) for v in values])
    return buf.getvalue()


def _safe(value):
    # Guard against CSV/formula injection when the file is opened in a spreadsheet.
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


def stream_transactions(db: Session, user_id: int, f: TransactionFilters) -> Iterator[str]:
    yield _row(TX_HEADER)
    stmt = filtered_query(user_id, f).execution_options(yield_per=500)
    for tx in db.scalars(stmt):
        yield _row([tx.id, tx.date.isoformat(), tx.type, tx.category.name, tx.description, f"{tx.amount:.2f}"])


def stream_monthly_report(db: Session, user_id: int, year: int, month: int, currency: str) -> Iterator[str]:
    start, end = month_bounds(year, month)
    inc, exp, count = aggregates.totals(db, user_id, start, end)
    yield _row(["SpendWise monthly report", month_key(year, month)])
    yield _row(["Currency", currency])
    yield _row([])
    yield _row(["Summary", "Amount"])
    yield _row(["Total income", f"{to_float(inc):.2f}"])
    yield _row(["Total expenses", f"{to_float(exp):.2f}"])
    yield _row(["Net savings", f"{to_float(inc - exp):.2f}"])
    yield _row(["Transactions", count])
    yield _row([])
    yield _row(["Category", "Type", "Amount", "Transactions"])
    for type_ in ("expense", "income"):
        for cat, amt, n in aggregates.category_totals(db, user_id, type_, start, end):
            yield _row([cat.name, type_, f"{to_float(amt):.2f}", n])
    yield _row([])
    yield _row(["Transactions"])
    yield from stream_transactions(
        db, user_id, TransactionFilters(start_date=start, end_date=end, sort="date_asc")
    )
