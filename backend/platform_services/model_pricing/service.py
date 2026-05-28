from dataclasses import dataclass
from typing import Any

from platform_services.model_pricing import store


@dataclass(frozen=True)
class CostEstimate:
    pricing_id: str
    provider: str
    model: str
    currency: str
    data_version: str
    input_cost: float
    cached_input_cost: float
    output_cost: float
    total_cost: float


def estimate_usage_cost(
    *,
    provider: str,
    model: str | None,
    usage: dict[str, Any] | None,
) -> dict[str, Any] | None:
    """用最新一批模型价格估算 usage 成本。"""
    if not model or not isinstance(usage, dict):
        return None

    last = usage.get("last") if isinstance(usage.get("last"), dict) else usage
    pricing = store.latest_pricing(provider, model)
    if not pricing:
        return None

    input_tokens = _number(last.get("input_tokens"))
    cached_input_tokens = _number(last.get("cached_input_tokens"))
    output_tokens = _number(last.get("output_tokens"))
    billable_input_tokens = max(0.0, input_tokens - cached_input_tokens)

    unit = _number(pricing.get("unit")) or 1_000_000
    input_cost = _cost_for_tokens(billable_input_tokens, pricing.get("input_per_1m"), unit)
    cached_input_cost = _cost_for_tokens(cached_input_tokens, pricing.get("cached_input_per_1m"), unit)
    output_cost = _cost_for_tokens(output_tokens, pricing.get("output_per_1m"), unit)
    total_cost = input_cost + cached_input_cost + output_cost

    estimate = CostEstimate(
        pricing_id=str(pricing["id"]),
        provider=pricing["provider"],
        model=pricing["model"],
        currency=pricing["currency"],
        data_version=pricing["data_version"],
        input_cost=input_cost,
        cached_input_cost=cached_input_cost,
        output_cost=output_cost,
        total_cost=total_cost,
    )
    return {
        "pricing_id": estimate.pricing_id,
        "provider": estimate.provider,
        "model": estimate.model,
        "currency": estimate.currency,
        "data_version": estimate.data_version,
        "input_cost": round(estimate.input_cost, 8),
        "cached_input_cost": round(estimate.cached_input_cost, 8),
        "output_cost": round(estimate.output_cost, 8),
        "total_cost": round(estimate.total_cost, 8),
    }


def attach_cost_estimate(payload: dict[str, Any], *, provider: str, model: str | None) -> None:
    """从 SDK payload 中提取 usage，并把成本估算写回 payload。"""
    usage = usage_from_payload(payload)
    estimate = estimate_usage_cost(provider=provider, model=model, usage=usage)
    if estimate:
        payload["cost_estimate"] = estimate


def usage_from_payload(payload: dict[str, Any]) -> dict[str, Any] | None:
    """兼容普通响应和流式 events 结构中的 token usage。"""
    if isinstance(payload.get("usage"), dict):
        return payload["usage"]

    events = payload.get("events")
    if not isinstance(events, list):
        return None

    for event in reversed(events):
        event_payload = event.get("payload") if isinstance(event, dict) else None
        if isinstance(event_payload, dict) and isinstance(event_payload.get("token_usage"), dict):
            return event_payload["token_usage"]
    return None


def _number(value: Any) -> float:
    return float(value) if isinstance(value, (int, float)) else 0.0


def _cost_for_tokens(tokens: float, price_per_unit: Any, unit: float) -> float:
    if not isinstance(price_per_unit, (int, float)) or unit <= 0:
        return 0.0
    return tokens * float(price_per_unit) / unit
