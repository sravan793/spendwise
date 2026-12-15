from decimal import ROUND_HALF_UP, Decimal
from typing import Any


def to_decimal(value: Any) -> Decimal:
    if value is None:
        return Decimal("0")
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def to_float(value: Any) -> float:
    return float(to_decimal(value).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def percent(part: Any, whole: Any) -> float | None:
    whole_d = to_decimal(whole)
    if whole_d == 0:
        return None
    return float((to_decimal(part) / whole_d * 100).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))
