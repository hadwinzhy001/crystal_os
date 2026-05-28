from datetime import date, datetime
from decimal import Decimal
from typing import Any

from database.connection import get_conn


def latest_pricing(provider: str, model: str) -> dict[str, Any] | None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, provider, model, currency, unit, input_per_1m, cached_input_per_1m,
                       output_per_1m, data_version, created_at
                FROM model_pricing
                WHERE provider = %s
                  AND model = %s
                ORDER BY data_version DESC, created_at DESC, id DESC
                LIMIT 1
                """,
                (provider, model),
            )
            row = cur.fetchone()
            return _serialize_pricing_row(row) if row else None


def _serialize_pricing_row(row) -> dict[str, Any]:
    return {
        "id": row[0],
        "provider": row[1],
        "model": row[2],
        "currency": row[3],
        "unit": row[4],
        "input_per_1m": _decimal_to_float(row[5]),
        "cached_input_per_1m": _decimal_to_float(row[6]),
        "output_per_1m": _decimal_to_float(row[7]),
        "data_version": _date_to_iso(row[8]),
        "created_at": _date_to_iso(row[9]),
    }


def _decimal_to_float(value: Any) -> float:
    if value is None:
        return 0.0
    if isinstance(value, Decimal):
        return float(value)
    return float(value)


def _date_to_iso(value: Any) -> str:
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return str(value)
