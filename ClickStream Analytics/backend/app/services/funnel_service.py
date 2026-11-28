from typing import Any, Dict, List, Optional
import pandas as pd
from pymongo.database import Database

from app.models.collections import Collections
from app.services.analytics import _parse_date_range


def _fetch_filtered_events_df(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    traffic_source: Optional[str] = None,
    campaign: Optional[str] = None,
    event_types: Optional[List[str]] = None,
) -> pd.DataFrame:
    query: Dict[str, Any] = {}
    ev_range = _parse_date_range(start_date, end_date)
    if ev_range:
        query["event_time"] = ev_range
    if traffic_source and traffic_source != "all":
        query["traffic_source"] = traffic_source
    if campaign and campaign != "all":
        query["campaign"] = campaign
    if event_types:
        query["event_type"] = {"$in": event_types}

    docs = list(
        db[Collections.EVENTS].find(
            query,
            {"_id": 0, "user_id": 1, "event_type": 1, "event_time": 1, "session_id": 1, "traffic_source": 1},
        )
    )
    if not docs:
        return pd.DataFrame(columns=["user_id", "event_type", "event_time", "session_id", "traffic_source"])

    df = pd.DataFrame(docs)
    df["event_time"] = pd.to_datetime(df["event_time"], errors="coerce")
    df = df.dropna(subset=["event_time"]).sort_values(["user_id", "event_time"])
    return df


def compute_independent_participation(df: pd.DataFrame) -> Dict[str, Any]:
    """Compute independent (non-nested) distinct-user participation per stage."""
    stages = ("view", "wishlist", "cart", "purchase")
    total_active_users = int(df["user_id"].nunique()) if not df.empty else 0

    stage_rows = []
    for stage in stages:
        sub = df[df["event_type"] == stage]
        distinct_users = int(sub["user_id"].nunique()) if not sub.empty else 0
        event_count = int(len(sub))
        pct_of_active = round((distinct_users / total_active_users) * 100.0, 2) if total_active_users > 0 else 0.0
        stage_rows.append(
            {
                "stage": stage,
                "label": stage.title(),
                "distinct_users": distinct_users,
                "event_count": event_count,
                "share_of_active_users_pct": pct_of_active,
            }
        )

    return {
        "total_active_users": total_active_users,
        "stages": stage_rows,
        "definition": (
            "Independent participation counts distinct users performing each event type anywhere in the filtered period. "
            "Because users may skip stages (e.g., direct add-to-cart or direct purchase), these counts are NOT strictly nested."
        ),
    }


def compute_sequential_funnel(df: pd.DataFrame) -> Dict[str, Any]:
    """Compute chronological sequential funnel progression and pairwise stage transitions."""
    if df.empty:
        return {
            "strict_funnel": [],
            "pairwise_transitions": [],
            "overall_sequential_conversion_pct": 0.0,
            "definition": "No events match the selected filters.",
        }

    # Earliest timestamp per user & event type for pairwise chronological transitions
    earliest = df.groupby(["user_id", "event_type"])["event_time"].min().unstack()
    for col in ("view", "wishlist", "cart", "purchase"):
        if col not in earliest.columns:
            earliest[col] = pd.NaT

    latest = df.groupby(["user_id", "event_type"])["event_time"].max().unstack()
    for col in ("view", "wishlist", "cart", "purchase"):
        if col not in latest.columns:
            latest[col] = pd.NaT

    view_users_mask = earliest["view"].notna()
    view_count = int(view_users_mask.sum())

    # Pairwise sequential progression (Stage A first timestamp <= any Stage B timestamp)
    view_to_wishlist = int((view_users_mask & latest["wishlist"].notna() & (earliest["view"] <= latest["wishlist"])).sum())
    view_to_cart = int((view_users_mask & latest["cart"].notna() & (earliest["view"] <= latest["cart"])).sum())

    cart_users_mask = earliest["cart"].notna()
    cart_count = int(cart_users_mask.sum())
    cart_to_purchase = int((cart_users_mask & latest["purchase"].notna() & (earliest["cart"] <= latest["purchase"])).sum())

    # Strictly nested 3-stage funnel: View -> Cart (after View) -> Purchase (after that Cart)
    view_times = df[df["event_type"] == "view"].groupby("user_id")["event_time"].min().rename("t_view")
    cart_after_view_df = df[df["event_type"] == "cart"].merge(view_times, on="user_id", how="inner")
    cart_after_view_df = cart_after_view_df[cart_after_view_df["event_time"] >= cart_after_view_df["t_view"]]
    t_cart = cart_after_view_df.groupby("user_id")["event_time"].min().rename("t_cart")

    purchase_after_cart_df = df[df["event_type"] == "purchase"].merge(t_cart, on="user_id", how="inner")
    purchase_after_cart_df = purchase_after_cart_df[purchase_after_cart_df["event_time"] >= purchase_after_cart_df["t_cart"]]
    nested_purchase_count = int(purchase_after_cart_df["user_id"].nunique())
    nested_cart_count = int(t_cart.shape[0])

    strict_counts = [
        ("view", "1. Product View", view_count),
        ("cart", "2. View -> Add to Cart", nested_cart_count),
        ("purchase", "3. View -> Cart -> Purchase", nested_purchase_count),
    ]

    strict_funnel = []
    top_count = strict_counts[0][2]
    prev_count = top_count
    for idx, (stage_key, label, users) in enumerate(strict_counts):
        if idx == 0:
            conv_prev = 100.0 if users > 0 else 0.0
            drop_prev = 0.0
        else:
            conv_prev = round((users / prev_count) * 100.0, 2) if prev_count > 0 else 0.0
            drop_prev = round(100.0 - conv_prev, 2) if prev_count > 0 else 0.0
        conv_top = round((users / top_count) * 100.0, 2) if top_count > 0 else 0.0
        strict_funnel.append(
            {
                "stage": stage_key,
                "label": label,
                "users": users,
                "stage_conversion_pct": conv_prev,
                "drop_off_pct": drop_prev,
                "cumulative_conversion_pct": conv_top,
            }
        )
        prev_count = users

    pairwise_transitions = [
        {
            "transition": "View -> Wishlist",
            "from_stage": "view",
            "to_stage": "wishlist",
            "from_users": view_count,
            "converted_users": view_to_wishlist,
            "conversion_pct": round((view_to_wishlist / view_count) * 100.0, 2) if view_count > 0 else 0.0,
            "drop_off_pct": round(100.0 - (view_to_wishlist / view_count) * 100.0, 2) if view_count > 0 else 0.0,
        },
        {
            "transition": "View -> Cart",
            "from_stage": "view",
            "to_stage": "cart",
            "from_users": view_count,
            "converted_users": view_to_cart,
            "conversion_pct": round((view_to_cart / view_count) * 100.0, 2) if view_count > 0 else 0.0,
            "drop_off_pct": round(100.0 - (view_to_cart / view_count) * 100.0, 2) if view_count > 0 else 0.0,
        },
        {
            "transition": "Cart -> Purchase",
            "from_stage": "cart",
            "to_stage": "purchase",
            "from_users": cart_count,
            "converted_users": cart_to_purchase,
            "conversion_pct": round((cart_to_purchase / cart_count) * 100.0, 2) if cart_count > 0 else 0.0,
            "drop_off_pct": round(100.0 - (cart_to_purchase / cart_count) * 100.0, 2) if cart_count > 0 else 0.0,
        },
    ]

    overall_seq_conv = round((nested_purchase_count / view_count) * 100.0, 2) if view_count > 0 else 0.0

    return {
        "strict_funnel": strict_funnel,
        "pairwise_transitions": pairwise_transitions,
        "overall_sequential_conversion_pct": overall_seq_conv,
        "definition": (
            "Strict sequential funnel requires chronological progression (View <= Cart <= Purchase) per user. "
            "Pairwise transitions measure users who completed stage B at or after their earliest stage A event."
        ),
    }


def get_funnel_overview(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    traffic_source: Optional[str] = None,
    campaign: Optional[str] = None,
    event_types: Optional[List[str]] = None,
) -> Dict[str, Any]:
    df = _fetch_filtered_events_df(db, start_date, end_date, traffic_source, campaign, event_types)
    independent = compute_independent_participation(df)
    sequential = compute_sequential_funnel(df)
    available_sources = sorted(
        [s for s in db[Collections.EVENTS].distinct("traffic_source") if s]
    )
    available_campaigns = sorted(
        [c for c in db[Collections.EVENTS].distinct("campaign") if c]
    )
    return {
        "independent_participation": independent,
        "sequential_progression": sequential,
        "filters": {
            "available_traffic_sources": available_sources,
            "available_campaigns": available_campaigns,
        },
    }


def get_funnel_dropoffs(
    db: Database,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    traffic_source: Optional[str] = None,
    campaign: Optional[str] = None,
) -> Dict[str, Any]:
    df = _fetch_filtered_events_df(db, start_date, end_date, traffic_source, campaign)
    sequential = compute_sequential_funnel(df)
    dropoffs = []
    for step in sequential["strict_funnel"][1:]:
        dropoffs.append(
            {
                "stage": step["label"],
                "remaining_users": step["users"],
                "stage_conversion_pct": step["stage_conversion_pct"],
                "drop_off_pct": step["drop_off_pct"],
            }
        )
    return {
        "strict_dropoffs": dropoffs,
        "pairwise_transitions": sequential["pairwise_transitions"],
        "overall_sequential_conversion_pct": sequential["overall_sequential_conversion_pct"],
    }
