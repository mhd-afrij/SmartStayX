"""Strict numeric and list validation helpers for ml-service payloads."""

from __future__ import annotations

import math
from typing import Any


def require_finite_float(value: Any, field: str, *, minimum: float | None = None, maximum: float | None = None) -> float:
    if isinstance(value, bool):
        raise ValueError(f"{field} must be a number")
    try:
        num = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{field} must be a number") from exc
    if not math.isfinite(num):
        raise ValueError(f"{field} must be finite")
    if minimum is not None and num < minimum:
        raise ValueError(f"{field} must be >= {minimum}")
    if maximum is not None and num > maximum:
        raise ValueError(f"{field} must be <= {maximum}")
    return num


def require_int(value: Any, field: str, *, minimum: int | None = None, maximum: int | None = None) -> int:
    if isinstance(value, bool) or isinstance(value, float):
        raise ValueError(f"{field} must be an integer")
    try:
        num = int(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{field} must be an integer") from exc
    if minimum is not None and num < minimum:
        raise ValueError(f"{field} must be >= {minimum}")
    if maximum is not None and num > maximum:
        raise ValueError(f"{field} must be <= {maximum}")
    return num
