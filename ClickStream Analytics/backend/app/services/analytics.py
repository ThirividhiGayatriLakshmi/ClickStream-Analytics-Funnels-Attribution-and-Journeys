import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from pymongo.database import Database

from app.database import bulk_upsert_records
from app.models.collections import Collections

logger = logging.getLogger("clickstream.analytics")


def _parse_date_range(start_date: Optional[str], end_date: Optional[str]) -> Dict[str, Any]:
    filt: Dict[str, Any] = {}
    if start_date:
        try:
            filt["$gte"] = datetime.fromisoformat(start_date.replace("Z", "+00:00")).replace(tzinfo=None)
        except ValueError:
            pass
    if end_date:
        try:
            dt = datetime.fromisoformat(end_date.replace("Z", "+00:00")).replace(tzinfo=None)
            if len(end_date) == 10:
                dt = dt.replace(hour=23, minute=59, second=59)
            filt["$lte"] = dt
        except ValueError:
            pass
    return filt


def compute_and_store_customer_features(db: Database) -> int:
    """Compute customer-level behavioral features from stored users, events, and orders."""
    users_docs = list(db[Collections.USERS].find({}, {"_id": 0, "user_id": 1, "registration_date": 1, "location": 1}))
    events_docs = list(
        db[Collections.EVENTS].find(
            {},
            {"_id": 0, "user_id": 1, "event_type": 1, "event_time": 1, "session_id": 1},
        )
    )
    orders_docs = list(
        db[Collections.ORDERS].find(
            {},
            {"_id": 0, "user_id": 1, "order_id": 1, "order_date": 1, "total_amount": 1},
        )
    )

    all_user_ids = set()
    for u in users_docs:
        all_user_ids.add(str(u["user_id"]))
    for e in events_docs:
        all_user_ids.add(str(e["user_id"]))
    for o in orders_docs:
        all_user_ids.add(str(o["user_id"]))

    if not all_user_ids:
        db[Collections.CUSTOMER_FEATURES].delete_many({})
        return 0

    base_df = pd.DataFrame({"user_id": sorted(all_user_ids)})

    if users_docs:
        u_df = pd.DataFrame(users_docs)[["user_id", "location"]].drop_duplicates("user_id")
        base_df = base_df.merge(u_df, on="user_id", how="left")
    else:
        base_df["location"] = "Unknown"
    base_df["location"] = base_df["location"].fillna("Unknown")

    max_ts_candidates: List[pd.Timestamp] = []

    if events_docs:
        e_df = pd.DataFrame(events_docs)
        e_df["event_time"] = pd.to_datetime(e_df["event_time"], errors="coerce")
        if not e_df["event_time"].dropna().empty:
            max_ts_candidates.append(e_df["event_time"].max())

        counts = (
            e_df.pivot_table(index="user_id", columns="event_type", values="session_id", aggfunc="count", fill_value=0)
            .reset_index()
        )
        for col in ("view", "wishlist", "cart", "purchase"):
            if col not in counts.columns:
                counts[col] = 0
        counts = counts.rename(
            columns={
                "view": "total_views",
                "wishlist": "wishlist_count",
                "cart": "cart_count",
                "purchase": "purchase_event_count",
            }
        )[["user_id", "total_views", "wishlist_count", "cart_count", "purchase_event_count"]]

        ev_agg = (
            e_df.groupby("user_id")
            .agg(
                total_events=("event_type", "count"),
                unique_sessions=("session_id", "nunique"),
                first_event_time=("event_time", "min"),
                last_event_time=("event_time", "max"),
            )
            .reset_index()
        )
        base_df = base_df.merge(counts, on="user_id", how="left").merge(ev_agg, on="user_id", how="left")
    else:
        for col in ("total_views", "wishlist_count", "cart_count", "purchase_event_count", "total_events", "unique_sessions"):
            base_df[col] = 0
        base_df["first_event_time"] = pd.NaT
        base_df["last_event_time"] = pd.NaT

    if orders_docs:
        o_df = pd.DataFrame(orders_docs)
        o_df["order_date"] = pd.to_datetime(o_df["order_date"], errors="coerce")
        o_df["total_amount"] = pd.to_numeric(o_df["total_amount"], errors="coerce").fillna(0.0)
        if not o_df["order_date"].dropna().empty:
            max_ts_candidates.append(o_df["order_date"].max())

        ord_agg = (
            o_df.groupby("user_id")
            .agg(
                order_count=("order_id", "nunique"),
                total_spending=("total_amount", "sum"),
                avg_order_value=("total_amount", "mean"),
                last_order_date=("order_date", "max"),
            )
            .reset_index()
        )
        base_df = base_df.merge(ord_agg, on="user_id", how="left")
    else:
        base_df["order_count"] = 0
        base_df["total_spending"] = 0.0
        base_df["avg_order_value"] = 0.0
        base_df["last_order_date"] = pd.NaT

    int_cols = [
        "total_views",
        "wishlist_count",
        "cart_count",
        "purchase_event_count",
        "total_events",
        "unique_sessions",
        "order_count",
    ]
    for col in int_cols:
        base_df[col] = base_df[col].fillna(0).astype(int)

    base_df["total_spending"] = base_df["total_spending"].fillna(0.0).round(2)
    base_df["avg_order_value"] = base_df["avg_order_value"].fillna(0.0).round(2)
    base_df["purchase_count"] = np.where(
        base_df["order_count"] > 0,
        base_df["order_count"],
        base_df["purchase_event_count"],
    ).astype(int)

    reference_ts = max(max_ts_candidates) if max_ts_candidates else pd.Timestamp.now("UTC").tz_localize(None)
    last_activity = base_df[["last_event_time", "last_order_date"]].max(axis=1)
    recency_days = (reference_ts - last_activity).dt.total_seconds() / 86400.0
    base_df["recency_days"] = recency_days.fillna(365.0).clip(lower=0.0).round(1)

    active_span = ((base_df["last_event_time"] - base_df["first_event_time"]).dt.total_seconds() / 86400.0).fillna(0.0)
    base_df["engagement_frequency"] = (
        base_df["total_events"] / np.maximum(active_span, 1.0)
    ).round(3)

    now = datetime.now(timezone.utc)
    records = []
    for row in base_df.to_dict(orient="records"):
        records.append(
            {
                "user_id": row["user_id"],
                "location": row["location"],
                "total_views": int(row["total_views"]),
                "wishlist_count": int(row["wishlist_count"]),
                "cart_count": int(row["cart_count"]),
                "purchase_event_count": int(row["purchase_event_count"]),
                "order_count": int(row["order_count"]),
                "purchase_count": int(row["purchase_count"]),
                "total_events": int(row["total_events"]),
                "unique_sessions": int(row["unique_sessions"]),
                "total_spending": float(row["total_spending"]),
                "avg_order_value": float(row["avg_order_value"]),
                "recency_days": float(row["recency_days"]),
                "engagement_frequency": float(row["engagement_frequency"]),
                "updated_at": now,
            }
        )

    db[Collections.CUSTOMER_FEATURES].delete_many({})
    bulk_upsert_records(db[Collections.CUSTOMER_FEATURES], "user_id", records, batch_size=2000)

    logger.info("Computed and stored customer features for %d users", len(records))
    return len(records)


def get_dashboard_overview(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Compute Executive Overview KPIs, event distribution, segment summary, and recent activity."""
    event_query: Dict[str, Any] = {}
    order_query: Dict[str, Any] = {}

    ev_range = _parse_date_range(start_date, end_date)
    if ev_range:
        event_query["event_time"] = ev_range
        order_query["order_date"] = ev_range

    total_users = db[Collections.USERS].count_documents({})
    total_products = db[Collections.PRODUCTS].count_documents({})
    total_events = db[Collections.EVENTS].count_documents(event_query)
    total_orders = db[Collections.ORDERS].count_documents(order_query)

    # Event distribution
    ev_pipeline = [
        {"$match": event_query},
        {"$group": {"_id": "$event_type", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
    ]
    ev_dist_raw = list(db[Collections.EVENTS].aggregate(ev_pipeline))
    event_distribution = []
    total_purchases = 0
    for row in ev_dist_raw:
        et = str(row["_id"])
        cnt = int(row["count"])
        if et == "purchase":
            total_purchases = cnt
        pct = round((cnt / total_events) * 100.0, 2) if total_events > 0 else 0.0
        event_distribution.append({"event_type": et, "count": cnt, "percentage": pct})

    # Active customers and conversion rate
    active_users_list = db[Collections.EVENTS].distinct("user_id", event_query)
    active_customers = len(active_users_list)
    if total_users == 0 and active_customers > 0:
        total_users = active_customers

    view_users = len(db[Collections.EVENTS].distinct("user_id", {**event_query, "event_type": "view"}))
    purchase_users = len(db[Collections.EVENTS].distinct("user_id", {**event_query, "event_type": "purchase"}))
    denom = view_users if view_users > 0 else active_customers
    overall_conversion_rate = round((purchase_users / denom) * 100.0, 2) if denom > 0 else 0.0

    # Revenue and AOV
    rev_pipeline = [
        {"$match": order_query},
        {"$group": {"_id": None, "revenue": {"$sum": "$total_amount"}, "avg_ov": {"$avg": "$total_amount"}}},
    ]
    rev_res = list(db[Collections.ORDERS].aggregate(rev_pipeline))
    revenue = round(float(rev_res[0].get("revenue") or 0.0), 2) if rev_res else 0.0
    average_order_value = round(float(rev_res[0].get("avg_ov") or 0.0), 2) if rev_res else 0.0

    # Segment distribution (compute if empty and features exist)
    seg_count = db[Collections.CUSTOMER_SEGMENTS].count_documents({})
    if seg_count == 0 and db[Collections.CUSTOMER_FEATURES].count_documents({}) > 0:
        from app.services.segmentation_service import run_segmentation
        run_segmentation(db, method="behavioral")

    seg_pipeline = [
        {"$group": {"_id": "$segment", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
    ]
    seg_raw = list(db[Collections.CUSTOMER_SEGMENTS].aggregate(seg_pipeline))
    total_seg = sum(int(r["count"]) for r in seg_raw)
    segment_distribution = [
        {
            "segment": str(r["_id"]),
            "count": int(r["count"]),
            "percentage": round((int(r["count"]) / total_seg) * 100.0, 2) if total_seg > 0 else 0.0,
        }
        for r in seg_raw
    ]

    # Recent activity
    recent_docs = list(
        db[Collections.EVENTS]
        .find(event_query, {"_id": 0})
        .sort("event_time", -1)
        .limit(15)
    )
    for d in recent_docs:
        if isinstance(d.get("event_time"), datetime):
            d["event_time"] = d["event_time"].isoformat()

    return {
        "kpis": {
            "total_users": total_users,
            "total_events": total_events,
            "total_products": total_products,
            "total_orders": total_orders,
            "total_purchases": total_purchases,
            "overall_conversion_rate": overall_conversion_rate,
            "average_order_value": average_order_value,
            "revenue": revenue,
            "active_customers": active_customers,
        },
        "event_distribution": event_distribution,
        "segment_distribution": segment_distribution,
        "recent_activity": recent_docs,
        "metric_definitions": {
            "overall_conversion_rate": "Distinct purchasing users divided by distinct viewing users (or active users if no views recorded).",
            "active_customers": "Distinct user_id count observed in events.",
        },
    }


def get_dashboard_events(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Return daily event trends, purchase trend, and customer activity series."""
    event_query: Dict[str, Any] = {}
    ev_range = _parse_date_range(start_date, end_date)
    if ev_range:
        event_query["event_time"] = ev_range

    docs = list(
        db[Collections.EVENTS].find(
            event_query,
            {"_id": 0, "event_time": 1, "event_type": 1, "user_id": 1, "session_id": 1},
        )
    )
    if not docs:
        return {"series": [], "total_events": 0}

    df = pd.DataFrame(docs)
    df["event_time"] = pd.to_datetime(df["event_time"], errors="coerce")
    df = df.dropna(subset=["event_time"])
    df["date"] = df["event_time"].dt.strftime("%Y-%m-%d")

    pivot = df.pivot_table(index="date", columns="event_type", values="user_id", aggfunc="count", fill_value=0)
    for col in ("view", "wishlist", "cart", "purchase"):
        if col not in pivot.columns:
            pivot[col] = 0

    activity = df.groupby("date").agg(
        active_users=("user_id", "nunique"),
        sessions=("session_id", "nunique"),
        total_events=("event_type", "count"),
    )

    merged = pivot[["view", "wishlist", "cart", "purchase"]].join(activity).reset_index().sort_values("date")
    series = [
        {
            "date": row["date"],
            "view": int(row["view"]),
            "wishlist": int(row["wishlist"]),
            "cart": int(row["cart"]),
            "purchase": int(row["purchase"]),
            "total_events": int(row["total_events"]),
            "active_users": int(row["active_users"]),
            "sessions": int(row["sessions"]),
        }
        for row in merged.to_dict(orient="records")
    ]
    return {"series": series, "total_events": int(len(df))}


def get_dashboard_revenue(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Return daily revenue, order volume, and average order value series."""
    order_query: Dict[str, Any] = {}
    ord_range = _parse_date_range(start_date, end_date)
    if ord_range:
        order_query["order_date"] = ord_range

    docs = list(
        db[Collections.ORDERS].find(
            order_query,
            {"_id": 0, "order_date": 1, "total_amount": 1, "order_id": 1},
        )
    )
    if not docs:
        return {"series": [], "total_revenue": 0.0, "total_orders": 0}

    df = pd.DataFrame(docs)
    df["order_date"] = pd.to_datetime(df["order_date"], errors="coerce")
    df["total_amount"] = pd.to_numeric(df["total_amount"], errors="coerce").fillna(0.0)
    df = df.dropna(subset=["order_date"])
    df["date"] = df["order_date"].dt.strftime("%Y-%m-%d")

    grouped = (
        df.groupby("date")
        .agg(
            revenue=("total_amount", "sum"),
            orders=("order_id", "nunique"),
            avg_order_value=("total_amount", "mean"),
        )
        .reset_index()
        .sort_values("date")
    )

    series = [
        {
            "date": row["date"],
            "revenue": round(float(row["revenue"]), 2),
            "orders": int(row["orders"]),
            "avg_order_value": round(float(row["avg_order_value"]), 2),
        }
        for row in grouped.to_dict(orient="records")
    ]
    return {
        "series": series,
        "total_revenue": round(float(df["total_amount"].sum()), 2),
        "total_orders": int(df["order_id"].nunique()),
    }
