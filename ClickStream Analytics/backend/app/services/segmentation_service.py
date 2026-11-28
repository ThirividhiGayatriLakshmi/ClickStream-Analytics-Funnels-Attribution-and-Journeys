import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from pymongo.database import Database
from sklearn.cluster import KMeans
from sklearn.metrics import calinski_harabasz_score, davies_bouldin_score, silhouette_score
from sklearn.preprocessing import StandardScaler

from app.database import bulk_upsert_records
from app.models.collections import Collections
from app.services.analytics import compute_and_store_customer_features

logger = logging.getLogger("clickstream.segmentation")

ORDERED_SEGMENT_NAMES = [
    "High Value Customer",
    "Potential Customer",
    "Browser",
    "Low Engagement",
]


def _assign_behavioral_segments(df: pd.DataFrame) -> pd.Series:
    """
    Assign interpretable customer segments using behavioral features:
    - High Value Customer: repeat buyers or buyers above median buyer spending
    - Potential Customer: single/low-spend buyers or active cart/wishlist users without purchase yet
    - Browser: view-only shoppers with >= 3 views and no cart/wishlist/purchase
    - Low Engagement: minimal activity users
    """
    buyers = df[df["purchase_count"] > 0]
    spend_threshold = float(buyers["total_spending"].median()) if not buyers.empty else 0.0

    def _classify(row: pd.Series) -> str:
        purchases = int(row["purchase_count"])
        spending = float(row["total_spending"])
        cart = int(row["cart_count"])
        wishlist = int(row["wishlist_count"])
        views = int(row["total_views"])

        if purchases >= 2 or (purchases >= 1 and spending >= spend_threshold and spend_threshold > 0):
            return "High Value Customer"
        if purchases >= 1 or cart > 0 or wishlist > 0:
            return "Potential Customer"
        if views >= 3:
            return "Browser"
        return "Low Engagement"

    return df.apply(_classify, axis=1)


def run_segmentation(
    db: Database,
    method: str = "behavioral",
    n_clusters: int = 4,
) -> Dict[str, Any]:
    """Run behavioral or K-Means customer segmentation and persist results in MongoDB."""
    feat_count = db[Collections.CUSTOMER_FEATURES].count_documents({})
    if feat_count == 0:
        feat_count = compute_and_store_customer_features(db)

    docs = list(db[Collections.CUSTOMER_FEATURES].find({}, {"_id": 0}))
    if not docs:
        return {
            "method": method,
            "total_customers": 0,
            "clusters_validated": False,
            "validation_metrics": None,
            "segments": [],
        }

    df = pd.DataFrame(docs)
    validation_metrics: Optional[Dict[str, Any]] = None
    clusters_validated = False

    if method == "kmeans" and len(df) >= max(n_clusters, 4):
        feature_cols = [
            "total_views",
            "wishlist_count",
            "cart_count",
            "purchase_count",
            "total_spending",
            "avg_order_value",
            "engagement_frequency",
            "recency_days",
        ]
        X = df[feature_cols].fillna(0.0).astype(float).values
        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X)

        k = min(max(int(n_clusters), 2), 6, len(df))
        km = KMeans(n_clusters=k, random_state=42, n_init=10)
        labels = km.fit_predict(X_scaled)
        df["cluster_id"] = labels

        # Compute real cluster evaluation metrics when >= 2 unique clusters exist
        unique_labels = np.unique(labels)
        if len(unique_labels) >= 2 and len(df) > len(unique_labels):
            sample_size = min(len(df), 3000)
            sil = float(
                silhouette_score(
                    X_scaled,
                    labels,
                    sample_size=sample_size if len(df) > sample_size else None,
                    random_state=42,
                )
            )
            db_idx = float(davies_bouldin_score(X_scaled, labels))
            ch_idx = float(calinski_harabasz_score(X_scaled, labels))
            validation_metrics = {
                "n_clusters": k,
                "silhouette_score": round(sil, 4),
                "davies_bouldin_index": round(db_idx, 4),
                "calinski_harabasz_index": round(ch_idx, 2),
                "inertia": round(float(km.inertia_), 2),
                "evaluated_sample_size": sample_size,
            }
            clusters_validated = True

        # Map clusters by composite engagement & spend score to interpretable labels
        cluster_rank = (
            df.groupby("cluster_id")[["total_spending", "purchase_count", "cart_count", "total_views"]]
            .mean()
            .assign(
                score=lambda x: x["total_spending"] * 1.0
                + x["purchase_count"] * 50.0
                + x["cart_count"] * 10.0
                + x["total_views"] * 1.0
            )
            .sort_values("score", ascending=False)
            .index.tolist()
        )
        mapping = {}
        for idx, cid in enumerate(cluster_rank):
            mapping[cid] = ORDERED_SEGMENT_NAMES[idx] if idx < len(ORDERED_SEGMENT_NAMES) else f"Cluster {idx + 1}"
        df["segment"] = df["cluster_id"].map(mapping)
    else:
        method = "behavioral"
        df["cluster_id"] = -1
        df["segment"] = _assign_behavioral_segments(df)

    now = datetime.now(timezone.utc)
    seg_records = []
    for row in df.to_dict(orient="records"):
        seg_records.append(
            {
                "user_id": row["user_id"],
                "segment": row["segment"],
                "cluster_id": int(row["cluster_id"]),
                "method": method,
                "total_views": int(row["total_views"]),
                "wishlist_count": int(row["wishlist_count"]),
                "cart_count": int(row["cart_count"]),
                "purchase_count": int(row["purchase_count"]),
                "total_spending": float(row["total_spending"]),
                "avg_order_value": float(row["avg_order_value"]),
                "engagement_frequency": float(row["engagement_frequency"]),
                "recency_days": float(row["recency_days"]),
                "updated_at": now,
            }
        )

    db[Collections.CUSTOMER_SEGMENTS].delete_many({})
    bulk_upsert_records(db[Collections.CUSTOMER_SEGMENTS], "user_id", seg_records, batch_size=2000)

    summary = _build_segment_summary(df)
    result_doc = {
        "result_type": "segmentation",
        "method": method,
        "total_customers": int(len(df)),
        "clusters_validated": clusters_validated,
        "validation_metrics": validation_metrics,
        "segments": summary,
        "computed_at": now,
    }
    db[Collections.ANALYTICS_RESULTS].insert_one(result_doc.copy())
    result_doc.pop("_id", None)
    return result_doc


def _build_segment_summary(df: pd.DataFrame) -> List[Dict[str, Any]]:
    total = len(df)
    grouped = (
        df.groupby("segment")
        .agg(
            customer_count=("user_id", "count"),
            avg_views=("total_views", "mean"),
            avg_wishlist=("wishlist_count", "mean"),
            avg_cart=("cart_count", "mean"),
            avg_purchases=("purchase_count", "mean"),
            avg_spending=("total_spending", "mean"),
            total_revenue=("total_spending", "sum"),
            avg_order_value=("avg_order_value", "mean"),
            avg_recency_days=("recency_days", "mean"),
            avg_engagement_frequency=("engagement_frequency", "mean"),
        )
        .reset_index()
    )
    rows = []
    for row in grouped.to_dict(orient="records"):
        cnt = int(row["customer_count"])
        rows.append(
            {
                "segment": row["segment"],
                "customer_count": cnt,
                "share_pct": round((cnt / total) * 100.0, 2) if total > 0 else 0.0,
                "avg_views": round(float(row["avg_views"]), 2),
                "avg_wishlist": round(float(row["avg_wishlist"]), 2),
                "avg_cart": round(float(row["avg_cart"]), 2),
                "avg_purchases": round(float(row["avg_purchases"]), 2),
                "avg_spending": round(float(row["avg_spending"]), 2),
                "total_revenue": round(float(row["total_revenue"]), 2),
                "avg_order_value": round(float(row["avg_order_value"]), 2),
                "avg_recency_days": round(float(row["avg_recency_days"]), 1),
                "avg_engagement_frequency": round(float(row["avg_engagement_frequency"]), 3),
            }
        )
    rows.sort(key=lambda r: r["customer_count"], reverse=True)
    return rows


def get_segmentation_overview(db: Database) -> Dict[str, Any]:
    """Return latest segmentation summary and validation status."""
    count = db[Collections.CUSTOMER_SEGMENTS].count_documents({})
    if count == 0 and db[Collections.CUSTOMER_FEATURES].count_documents({}) > 0:
        return run_segmentation(db, method="behavioral")

    latest_meta = db[Collections.ANALYTICS_RESULTS].find_one(
        {"result_type": "segmentation"},
        {"_id": 0},
        sort=[("computed_at", -1)],
    )
    if latest_meta:
        if hasattr(latest_meta.get("computed_at"), "isoformat"):
            latest_meta["computed_at"] = latest_meta["computed_at"].isoformat()
        return latest_meta

    docs = list(db[Collections.CUSTOMER_SEGMENTS].find({}, {"_id": 0}))
    if not docs:
        return {
            "method": "behavioral",
            "total_customers": 0,
            "clusters_validated": False,
            "validation_metrics": None,
            "segments": [],
        }

    df = pd.DataFrame(docs)
    return {
        "method": docs[0].get("method", "behavioral"),
        "total_customers": len(df),
        "clusters_validated": False,
        "validation_metrics": None,
        "segments": _build_segment_summary(df),
    }


def get_segmented_customers(
    db: Database,
    segment: Optional[str] = None,
    search: Optional[str] = None,
    sort_by: str = "total_spending",
    sort_order: str = "desc",
    skip: int = 0,
    limit: int = 25,
) -> Dict[str, Any]:
    """Return paginated customer-level segmentation records."""
    if db[Collections.CUSTOMER_SEGMENTS].count_documents({}) == 0 and db[Collections.CUSTOMER_FEATURES].count_documents({}) > 0:
        run_segmentation(db, method="behavioral")

    query: Dict[str, Any] = {}
    if segment and segment != "all":
        query["segment"] = segment
    if search:
        query["user_id"] = {"$regex": search, "$options": "i"}

    allowed_sort = {
        "user_id",
        "total_views",
        "wishlist_count",
        "cart_count",
        "purchase_count",
        "total_spending",
        "avg_order_value",
        "recency_days",
        "engagement_frequency",
    }
    sort_field = sort_by if sort_by in allowed_sort else "total_spending"
    direction = -1 if sort_order.lower() == "desc" else 1

    total = db[Collections.CUSTOMER_SEGMENTS].count_documents(query)
    items = list(
        db[Collections.CUSTOMER_SEGMENTS]
        .find(query, {"_id": 0})
        .sort(sort_field, direction)
        .skip(skip)
        .limit(limit)
    )
    for item in items:
        if hasattr(item.get("updated_at"), "isoformat"):
            item["updated_at"] = item["updated_at"].isoformat()

    return {"items": items, "total": total, "skip": skip, "limit": limit}
