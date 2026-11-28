from collections import Counter
from typing import Any, Dict, List, Optional
import pandas as pd
from pymongo.database import Database

from app.models.collections import Collections
from app.services.analytics import _parse_date_range


def get_user_journey(
    db: Database,
    user_id: str,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    event_type: Optional[str] = None,
    purchased_only: Optional[bool] = None,
) -> Dict[str, Any]:
    """Reconstruct chronological customer event sequence and session journeys for a user."""
    query: Dict[str, Any] = {"user_id": user_id}
    ev_range = _parse_date_range(start_date, end_date)
    if ev_range:
        query["event_time"] = ev_range
    if event_type and event_type != "all":
        query["event_type"] = event_type

    events = list(
        db[Collections.EVENTS]
        .find(query, {"_id": 0})
        .sort("event_time", 1)
        .limit(1000)
    )

    user_profile = db[Collections.USERS].find_one({"user_id": user_id}, {"_id": 0})
    user_orders = list(db[Collections.ORDERS].find({"user_id": user_id}, {"_id": 0}).sort("order_date", -1))
    has_purchased = any(e.get("event_type") == "purchase" for e in events) or len(user_orders) > 0

    if purchased_only is True and not has_purchased:
        events = []
    elif purchased_only is False and has_purchased:
        events = []

    product_ids = list({e["product_id"] for e in events if e.get("product_id")})
    product_map = {}
    if product_ids:
        for p in db[Collections.PRODUCTS].find({"product_id": {"$in": product_ids}}, {"_id": 0}):
            product_map[p["product_id"]] = p

    timeline = []
    sessions_map: Dict[str, List[Dict[str, Any]]] = {}
    stage_counts = Counter()

    for ev in events:
        pid = ev.get("product_id")
        prod = product_map.get(pid, {})
        ts = ev["event_time"].isoformat() if hasattr(ev.get("event_time"), "isoformat") else str(ev.get("event_time"))
        item = {
            "event_id": ev.get("event_id"),
            "event_type": ev.get("event_type"),
            "event_time": ts,
            "session_id": ev.get("session_id", "unknown"),
            "product_id": pid,
            "product_name": prod.get("product_name", pid),
            "category": prod.get("category", "Unknown"),
            "traffic_source": ev.get("traffic_source", "direct"),
            "campaign": ev.get("campaign", "none"),
        }
        timeline.append(item)
        stage_counts[ev.get("event_type", "unknown")] += 1
        sessions_map.setdefault(item["session_id"], []).append(item)

    sessions = []
    for sid, sevents in sessions_map.items():
        path = " -> ".join(e["event_type"] for e in sevents)
        sessions.append(
            {
                "session_id": sid,
                "event_count": len(sevents),
                "converted": any(e["event_type"] == "purchase" for e in sevents),
                "start_time": sevents[0]["event_time"],
                "end_time": sevents[-1]["event_time"],
                "path": path,
                "events": sevents,
            }
        )

    for o in user_orders:
        if hasattr(o.get("order_date"), "isoformat"):
            o["order_date"] = o["order_date"].isoformat()

    if user_profile and hasattr(user_profile.get("registration_date"), "isoformat"):
        user_profile["registration_date"] = user_profile["registration_date"].isoformat()

    return {
        "user_id": user_id,
        "user_profile": user_profile,
        "has_purchased": has_purchased,
        "total_events": len(timeline),
        "stage_counts": dict(stage_counts),
        "sessions_count": len(sessions),
        "sessions": sessions,
        "timeline": timeline,
        "orders": user_orders,
    }


def _load_journey_events_df(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    event_type: Optional[str] = None,
    purchased_only: Optional[bool] = None,
) -> pd.DataFrame:
    query: Dict[str, Any] = {}
    ev_range = _parse_date_range(start_date, end_date)
    if ev_range:
        query["event_time"] = ev_range
    if event_type and event_type != "all":
        query["event_type"] = event_type

    docs = list(
        db[Collections.EVENTS].find(
            query,
            {"_id": 0, "user_id": 1, "session_id": 1, "event_type": 1, "event_time": 1},
        )
    )
    if not docs:
        return pd.DataFrame(columns=["user_id", "session_id", "event_type", "event_time"])

    df = pd.DataFrame(docs)
    df["event_time"] = pd.to_datetime(df["event_time"], errors="coerce")
    df = df.dropna(subset=["event_time"]).sort_values(["user_id", "session_id", "event_time"])

    if purchased_only is not None:
        session_has_purchase = df.groupby(["user_id", "session_id"])["event_type"].transform(
            lambda s: (s == "purchase").any()
        )
        df = df[session_has_purchase] if purchased_only else df[~session_has_purchase]

    return df


def _compress_sequence(seq: List[str], max_len: int = 6) -> str:
    compressed: List[str] = []
    for step in seq:
        if not compressed or compressed[-1] != step:
            compressed.append(step)
        if len(compressed) >= max_len:
            break
    return " -> ".join(compressed)


def get_top_paths(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    event_type: Optional[str] = None,
    purchased_only: Optional[bool] = None,
    limit: int = 15,
) -> Dict[str, Any]:
    """Identify frequently observed session navigation paths and average events before purchase."""
    df = _load_journey_events_df(db, start_date, end_date, event_type, purchased_only)
    if df.empty:
        return {
            "top_paths": [],
            "avg_events_before_purchase": 0.0,
            "total_sessions": 0,
            "converting_sessions": 0,
            "sample_users": [],
        }

    path_counter: Counter = Counter()
    path_conversions: Counter = Counter()
    events_before_purchase: List[int] = []
    total_sessions = 0
    converting_sessions = 0

    for (_, _), group in df.groupby(["user_id", "session_id"], sort=False):
        total_sessions += 1
        seq = group["event_type"].tolist()
        path_str = _compress_sequence(seq)
        path_counter[path_str] += 1
        if "purchase" in seq:
            converting_sessions += 1
            path_conversions[path_str] += 1
            first_purchase_idx = seq.index("purchase")
            events_before_purchase.append(first_purchase_idx)

    top_paths = []
    for path_str, count in path_counter.most_common(limit):
        conv = path_conversions[path_str]
        top_paths.append(
            {
                "path": path_str,
                "session_count": count,
                "share_pct": round((count / total_sessions) * 100.0, 2) if total_sessions > 0 else 0.0,
                "converting_sessions": conv,
                "conversion_rate_pct": round((conv / count) * 100.0, 2) if count > 0 else 0.0,
            }
        )

    avg_before = (
        round(sum(events_before_purchase) / len(events_before_purchase), 2)
        if events_before_purchase
        else 0.0
    )

    sample_users = df["user_id"].drop_duplicates().head(20).tolist()

    return {
        "top_paths": top_paths,
        "avg_events_before_purchase": avg_before,
        "total_sessions": total_sessions,
        "converting_sessions": converting_sessions,
        "sample_users": sample_users,
    }


def get_event_transitions(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    purchased_only: Optional[bool] = None,
) -> Dict[str, Any]:
    """Compute stage-to-stage transition counts across chronological session journeys for flow/Sankey diagrams."""
    df = _load_journey_events_df(db, start_date, end_date, None, purchased_only)
    if df.empty:
        return {"nodes": [], "links": [], "transitions_table": []}

    df["next_event"] = df.groupby(["user_id", "session_id"])["event_type"].shift(-1).fillna("exit")
    pair_counts = df.groupby(["event_type", "next_event"]).size().reset_index(name="count")
    pair_counts = pair_counts.sort_values("count", ascending=False)

    total_transitions = int(pair_counts["count"].sum())
    nodes_set = set()
    links = []
    transitions_table = []

    for row in pair_counts.to_dict(orient="records"):
        src = str(row["event_type"])
        tgt = str(row["next_event"])
        cnt = int(row["count"])
        nodes_set.add(src)
        nodes_set.add(tgt)
        pct = round((cnt / total_transitions) * 100.0, 2) if total_transitions > 0 else 0.0
        links.append({"source": src, "target": tgt, "value": cnt, "percentage": pct})
        transitions_table.append({"source": src, "target": tgt, "count": cnt, "percentage": pct})

    ordered_nodes = [n for n in ("view", "wishlist", "cart", "purchase", "exit") if n in nodes_set]
    for extra in sorted(nodes_set):
        if extra not in ordered_nodes:
            ordered_nodes.append(extra)

    return {
        "nodes": [{"id": n, "label": n.title()} for n in ordered_nodes],
        "links": links,
        "transitions_table": transitions_table,
    }
