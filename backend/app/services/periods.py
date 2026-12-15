"""Date helpers for month-based reporting."""
import calendar
import datetime as dt
import re

from app.core.exceptions import BadRequestError

_MONTH_RE = re.compile(r"^(\d{4})-(\d{2})$")


def parse_month(value: str | None, today: dt.date | None = None) -> tuple[int, int]:
    """Parse 'YYYY-MM'; defaults to the current month."""
    if not value:
        today = today or dt.date.today()
        return today.year, today.month
    m = _MONTH_RE.match(value)
    if not m:
        raise BadRequestError("month must be in YYYY-MM format")
    year, month = int(m.group(1)), int(m.group(2))
    if not (1 <= month <= 12 and 2000 <= year <= 2100):
        raise BadRequestError("month is out of range")
    return year, month


def month_bounds(year: int, month: int) -> tuple[dt.date, dt.date]:
    last = calendar.monthrange(year, month)[1]
    return dt.date(year, month, 1), dt.date(year, month, last)


def shift_month(year: int, month: int, delta: int) -> tuple[int, int]:
    idx = year * 12 + (month - 1) + delta
    return idx // 12, idx % 12 + 1


def months_between(start: dt.date, end: dt.date) -> list[tuple[int, int]]:
    """Every (year, month) touched by the inclusive date range."""
    out: list[tuple[int, int]] = []
    y, m = start.year, start.month
    while (y, m) <= (end.year, end.month):
        out.append((y, m))
        y, m = shift_month(y, m, 1)
    return out


def month_key(year: int, month: int) -> str:
    return f"{year:04d}-{month:02d}"


def month_label(year: int, month: int) -> str:
    return f"{calendar.month_abbr[month]} {year}"
