from collections import defaultdict
from typing import Any, Dict, List, Optional
import pandas as pd
from pymongo.database import Database

from app.models.collections import Collections
from app.services.analytics import _parse_date_range

METHODOLOGY_NOTE = (
    "Attribution metrics are descriptive touchpoint credit allocations computed across observed pre-purchase journeys. "
    "They summarize correlation in historical paths and do not imply causal incremental marketing impact."
)


def _extract_converting_paths(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> List[List[Dict[str, Any]]]:
    """
    For every user who made at least one purchase event, extract all chronological
    pre-purchase touchpoints (view, wishlist, cart) occurring strictly before their purchase event.
    """
    query: Dict[str, Any] = {}
    ev_range = _parse_date_range(start_date, end_date)
    if ev_range:
        query["event_time"] = ev_range

    docs = list(
        db[Collections.EVENTS].find(
            query,
            {
                "_id": 0,
                "user_id": 1,
                "event_type": 1,
                "event_time": 1,
                "traffic_source": 1,
                "campaign": 1,
                "session_id": 1,
            },
        )
    )
    if not docs:
        return []

    df = pd.DataFrame(docs)
    df["event_time"] = pd.to_datetime(df["event_time"], errors="coerce")
    df = df.dropna(subset=["event_time"]).sort_values(["user_id", "event_time"])
    df["traffic_source"] = df["traffic_source"].fillna("direct").astype(str)
    df["campaign"] = df["campaign"].fillna("none").astype(str)

    purchasing_users = df[df["event_type"] == "purchase"]["user_id"].unique()
    if len(purchasing_users) == 0:
        return []

    sub = df[df["user_id"].isin(purchasing_users)]
    paths: List[List[Dict[str, Any]]] = []

    for _, group in sub.groupby("user_id", sort=False):
        records = group.to_dict(orient="records")
        # Use events prior to the user's purchase event(s) — first conversion path per user
        first_purchase_time = None
        for rec in records:
            if rec["event_type"] == "purchase":
                first_purchase_time = rec["event_time"]
                break
        if first_purchase_time is None:
            continue

        pre_touches = [
            r for r in records if r["event_type"] != "purchase" and r["event_time"] <= first_purchase_time
        ]
        if pre_touches:
            paths.append(pre_touches)

    return paths


def _format_distribution(counts: Dict[str, float]) -> List[Dict[str, Any]]:
    total = sum(counts.values())
    rows = []
    for key, val in sorted(counts.items(), key=lambda x: x[1], reverse=True):
        rows.append(
            {
                "key": key,
                "label": key.replace("_", " ").title(),
                "credit": round(float(val), 2),
                "percentage": round((float(val) / total) * 100.0, 2) if total > 0 else 0.0,
            }
        )
    return rows


def _compute_channel_and_campaign_tables(
    paths: List[List[Dict[str, Any]]],
    model: str,
) -> Dict[str, Any]:
    touchpoint_scores: Dict[str, float] = defaultdict(float)
    channel_scores: Dict[str, float] = defaultdict(float)
    campaign_scores: Dict[str, float] = defaultdict(float)

    for path in paths:
        n = len(path)
        if n == 0:
            continue

        if model == "first_touch":
            weights = [1.0 if i == 0 else 0.0 for i in range(n)]
        elif model == "last_touch":
            weights = [1.0 if i == n - 1 else 0.0 for i in range(n)]
        elif model == "assisted":
            # Every pre-purchase touchpoint receives 1 assisted touch count
            weights = [1.0 for _ in range(n)]
        elif model == "linear":
            w = 1.0 / n
            weights = [w for _ in range(n)]
        elif model == "position_based":
            if n == 1:
                weights = [1.0]
            elif n == 2:
                weights = [0.5, 0.5]
            else:
                mid_w = 0.2 / (n - 2)
                weights = [0.4 if i == 0 else (0.4 if i == n - 1 else mid_w) for i in range(n)]
        else:
            weights = [1.0 / n for _ in range(n)]

        for touch, w in zip(path, weights):
            if w <= 0:
                continue
            touchpoint_scores[str(touch["event_type"])] += w
            channel_scores[str(touch["traffic_source"])] += w
            campaign_scores[str(touch["campaign"])] += w

    return {
        "model": model,
        "converting_journeys_analyzed": len(paths),
        "by_touchpoint_type": _format_distribution(touchpoint_scores),
        "by_traffic_source": _format_distribution(channel_scores),
        "by_campaign": _format_distribution(campaign_scores),
        "methodology_note": METHODOLOGY_NOTE,
    }


def get_attribution_by_model(
    db: Database,
    model: str,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    paths = _extract_converting_paths(db, start_date, end_date)
    return _compute_channel_and_campaign_tables(paths, model)


def get_multi_touch_attribution(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Return Linear and Position-Based (40/20/40) multi-touch models plus cross-model comparison."""
    paths = _extract_converting_paths(db, start_date, end_date)
    first_touch = _compute_channel_and_campaign_tables(paths, "first_touch")
    last_touch = _compute_channel_and_campaign_tables(paths, "last_touch")
    assisted = _compute_channel_and_campaign_tables(paths, "assisted")
    linear = _compute_channel_and_campaign_tables(paths, "linear")
    position_based = _compute_channel_and_campaign_tables(paths, "position_based")

    # Build channel comparison table across all 5 models
    channels = sorted(
        {
            item["key"]
            for model_res in (first_touch, last_touch, assisted, linear, position_based)
            for item in model_res["by_traffic_source"]
        }
    )

    def _lookup(model_res: Dict[str, Any], field: str, key: str) -> float:
        for item in model_res[field]:
            if item["key"] == key:
                return item["credit"]
        return 0.0

    channel_comparison = [
        {
            "traffic_source": ch,
            "first_touch": _lookup(first_touch, "by_traffic_source", ch),
            "last_touch": _lookup(last_touch, "by_traffic_source", ch),
            "assisted": _lookup(assisted, "by_traffic_source", ch),
            "linear": _lookup(linear, "by_traffic_source", ch),
            "position_based": _lookup(position_based, "by_traffic_source", ch),
        }
        for ch in channels
    ]

    campaigns = sorted(
        {
            item["key"]
            for model_res in (first_touch, last_touch, assisted, linear, position_based)
            for item in model_res["by_campaign"]
        }
    )
    campaign_comparison = [
        {
            "campaign": cp,
            "first_touch": _lookup(first_touch, "by_campaign", cp),
            "last_touch": _lookup(last_touch, "by_campaign", cp),
            "assisted": _lookup(assisted, "by_campaign", cp),
            "linear": _lookup(linear, "by_campaign", cp),
            "position_based": _lookup(position_based, "by_campaign", cp),
        }
        for cp in campaigns
    ]

    return {
        "converting_journeys_analyzed": len(paths),
        "linear": linear,
        "position_based": position_based,
        "channel_comparison": channel_comparison,
        "campaign_comparison": campaign_comparison,
        "methodology_note": METHODOLOGY_NOTE,
    }
