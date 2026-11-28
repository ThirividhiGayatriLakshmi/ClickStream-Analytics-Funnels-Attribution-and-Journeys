import io
import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from fastapi import HTTPException, status
from pymongo.database import Database

from app.database import bulk_upsert_records
from app.models.collections import Collections, DATASET_COLLECTIONS
from app.utils.security import sanitize_text

logger = logging.getLogger("clickstream.preprocessing")

DATASET_SCHEMAS: Dict[str, Dict[str, Any]] = {
    "users": {
        "required": ["user_id", "name", "email", "registration_date", "location"],
        "id_field": "user_id",
        "timestamp_fields": ["registration_date"],
        "aliases": {"created_at": "registration_date", "signup_date": "registration_date"},
    },
    "products": {
        "required": ["product_id", "category", "product_name", "price"],
        "id_field": "product_id",
        "timestamp_fields": [],
        "aliases": {"name": "product_name", "title": "product_name"},
    },
    "orders": {
        "required": ["order_id", "user_id", "order_date", "total_amount", "order_status"],
        "id_field": "order_id",
        "timestamp_fields": ["order_date"],
        "aliases": {"amount": "total_amount", "status": "order_status", "created_at": "order_date"},
    },
    "order_items": {
        "required": ["order_id", "product_id", "quantity", "price"],
        "id_field": "order_item_id",
        "timestamp_fields": [],
        "aliases": {"item_price": "price", "unit_price": "price", "qty": "quantity"},
    },
    "events": {
        "required": [
            "event_id",
            "user_id",
            "product_id",
            "event_type",
            "event_time",
            "session_id",
            "traffic_source",
            "campaign",
        ],
        "id_field": "event_id",
        "timestamp_fields": ["event_time"],
        "aliases": {"timestamp": "event_time", "created_at": "event_time", "source": "traffic_source"},
    },
    "reviews": {
        "required": ["review_id", "user_id", "product_id", "rating"],
        "id_field": "review_id",
        "timestamp_fields": ["review_date"],
        "aliases": {"created_at": "review_date", "score": "rating"},
    },
}

EVENT_TYPE_MAP = {
    "view": "view",
    "product_view": "view",
    "page_view": "view",
    "viewed": "view",
    "wishlist": "wishlist",
    "add_to_wishlist": "wishlist",
    "wish_list": "wishlist",
    "favorite": "wishlist",
    "cart": "cart",
    "add_to_cart": "cart",
    "addtocart": "cart",
    "purchase": "purchase",
    "buy": "purchase",
    "order": "purchase",
    "checkout_complete": "purchase",
}


def _normalize_columns(df: pd.DataFrame, dataset_type: str) -> pd.DataFrame:
    schema = DATASET_SCHEMAS[dataset_type]
    aliases = schema["aliases"]
    renamed = {}
    for col in df.columns:
        clean = str(col).strip().lower().replace(" ", "_")
        if clean in aliases and aliases[clean] not in [str(c).strip().lower().replace(" ", "_") for c in df.columns]:
            renamed[col] = aliases[clean]
        else:
            renamed[col] = clean
    return df.rename(columns=renamed)


def _standardize_event_type(val: Any) -> Optional[str]:
    if pd.isna(val):
        return None
    key = str(val).strip().lower().replace(" ", "_").replace("-", "_")
    return EVENT_TYPE_MAP.get(key)


def _serialize_preview_value(v: Any) -> Any:
    if isinstance(v, (pd.Timestamp, datetime)):
        return v.isoformat()
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.floating,)):
        return None if np.isnan(v) else float(v)
    if pd.isna(v):
        return None
    return v


def _df_to_mongo_records(df: pd.DataFrame, dataset_id: str) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    for row in df.to_dict(orient="records"):
        clean_row: Dict[str, Any] = {"dataset_id": dataset_id}
        for k, v in row.items():
            if isinstance(v, pd.Timestamp):
                clean_row[k] = v.to_pydatetime()
            elif isinstance(v, (np.integer,)):
                clean_row[k] = int(v)
            elif isinstance(v, (np.floating,)):
                clean_row[k] = None if np.isnan(v) else float(v)
            elif pd.isna(v):
                clean_row[k] = None
            else:
                clean_row[k] = v
        records.append(clean_row)
    return records


def process_and_store_csv(
    db: Database,
    file_bytes: bytes,
    filename: str,
    dataset_type: str,
    actor_email: str,
    replace_existing: bool = False,
    preview_only: bool = False,
) -> Dict[str, Any]:
    """Validate, clean, preprocess, and optionally store a CSV dataset into MongoDB."""
    if dataset_type not in DATASET_SCHEMAS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported dataset type '{dataset_type}'. Supported types: {', '.join(DATASET_SCHEMAS.keys())}.",
        )

    if not file_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded CSV file is empty.")

    try:
        df = pd.read_csv(io.BytesIO(file_bytes))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to parse CSV file: {exc}",
        )

    if df.empty and len(df.columns) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CSV file contains no columns or data.")

    df = _normalize_columns(df, dataset_type)
    schema = DATASET_SCHEMAS[dataset_type]
    missing_cols = [c for c in schema["required"] if c not in df.columns]
    if missing_cols:
        raise HTTPException(
            status_code=422,
            detail=f"Missing required columns for '{dataset_type}': {', '.join(missing_cols)}",
        )

    total_rows_raw = int(len(df))
    missing_values = {str(col): int(cnt) for col, cnt in df.isna().sum().items() if int(cnt) > 0}
    warnings: List[str] = []

    id_field = schema["id_field"]
    if dataset_type == "order_items" and "order_item_id" not in df.columns:
        df["order_item_id"] = [f"{r_oid}_{r_pid}_{idx}" for idx, (r_oid, r_pid) in enumerate(zip(df["order_id"], df["product_id"]))]

    # Drop rows missing critical identifiers
    critical_ids = [id_field]
    if dataset_type in ("orders", "events", "reviews"):
        critical_ids.append("user_id")
    if dataset_type in ("order_items", "reviews"):
        critical_ids.append("product_id")
    if dataset_type == "order_items":
        critical_ids.append("order_id")

    before_id_drop = len(df)
    df = df.dropna(subset=[c for c in critical_ids if c in df.columns]).copy()
    if len(df) < before_id_drop:
        warnings.append(f"Dropped {before_id_drop - len(df)} row(s) with missing primary or foreign identifiers.")

    # Normalize ID columns to clean strings
    for col in ["user_id", "product_id", "order_id", "order_item_id", "event_id", "review_id", "session_id"]:
        if col in df.columns:
            df[col] = df[col].astype(str).str.strip()
            df = df[df[col] != ""]

    # Deduplicate by primary ID
    before_dedup = len(df)
    df = df.drop_duplicates(subset=[id_field], keep="first").copy()
    duplicate_rows_removed = int(before_dedup - len(df))

    # Timestamp parsing and validation
    invalid_timestamps_count = 0
    for ts_col in schema["timestamp_fields"]:
        if ts_col in df.columns:
            parsed = pd.to_datetime(df[ts_col], errors="coerce", utc=True)
            invalid_mask = parsed.isna()
            invalid_count = int(invalid_mask.sum())
            invalid_timestamps_count += invalid_count
            if invalid_count > 0:
                df = df[~invalid_mask].copy()
                parsed = parsed[~invalid_mask]
                warnings.append(f"Removed {invalid_count} row(s) with invalid '{ts_col}' timestamps.")
            df[ts_col] = parsed.dt.tz_convert("UTC").dt.tz_localize(None)

    # Dataset-specific cleaning & standardization
    invalid_reference_rows = 0
    if dataset_type == "users":
        df["name"] = df["name"].fillna("Unknown User").astype(str).map(lambda x: sanitize_text(x, 120))
        df["email"] = df["email"].fillna("").astype(str).str.strip().str.lower()
        df["location"] = df["location"].fillna("Unknown").astype(str).map(lambda x: sanitize_text(x, 120))

    elif dataset_type == "products":
        df["category"] = df["category"].fillna("Uncategorized").astype(str).map(lambda x: sanitize_text(x, 100))
        df["product_name"] = df["product_name"].fillna("Unnamed Product").astype(str).map(lambda x: sanitize_text(x, 200))
        df["price"] = pd.to_numeric(df["price"], errors="coerce").fillna(0.0).clip(lower=0.0)

    elif dataset_type == "orders":
        df["total_amount"] = pd.to_numeric(df["total_amount"], errors="coerce").fillna(0.0).clip(lower=0.0)
        df["order_status"] = df["order_status"].fillna("completed").astype(str).str.strip().str.lower()

    elif dataset_type == "order_items":
        df["quantity"] = pd.to_numeric(df["quantity"], errors="coerce").fillna(1).astype(int).clip(lower=1)
        df["price"] = pd.to_numeric(df["price"], errors="coerce").fillna(0.0).clip(lower=0.0)

    elif dataset_type == "events":
        df["event_type"] = df["event_type"].map(_standardize_event_type)
        invalid_ev = int(df["event_type"].isna().sum())
        if invalid_ev > 0:
            df = df.dropna(subset=["event_type"]).copy()
            warnings.append(f"Removed {invalid_ev} event(s) with unrecognized event_type.")
        df["product_id"] = df["product_id"].fillna("unknown").astype(str).str.strip()
        df["session_id"] = df["session_id"].fillna("unknown_session").astype(str).str.strip()
        df["traffic_source"] = (
            df["traffic_source"].fillna("direct").astype(str).str.strip().replace({"": "direct", "nan": "direct"})
        )
        df["campaign"] = (
            df["campaign"].fillna("none").astype(str).str.strip().replace({"": "none", "nan": "none"})
        )

    elif dataset_type == "reviews":
        df["rating"] = pd.to_numeric(df["rating"], errors="coerce").fillna(3.0).clip(lower=1.0, upper=5.0)
        if "review_text" in df.columns:
            df["review_text"] = df["review_text"].fillna("").astype(str).map(lambda x: sanitize_text(x, 1000))

    # Optional referential integrity check if users/products already exist in MongoDB (only warn/filter if non-empty and not replacing)
    if dataset_type in ("events", "orders", "reviews") and not replace_existing:
        existing_users_count = db[Collections.USERS].count_documents({})
        if existing_users_count > 0:
            known_users = set(doc["user_id"] for doc in db[Collections.USERS].find({}, {"user_id": 1, "_id": 0}))
            unmatched = int((~df["user_id"].isin(known_users)).sum())
            if unmatched > 0:
                invalid_reference_rows += unmatched
                warnings.append(
                    f"{unmatched} row(s) reference user_id values not yet present in the users collection."
                )

    valid_rows_stored = int(len(df))
    dropped_rows = max(0, total_rows_raw - valid_rows_stored)

    # Dataset statistics summary
    statistics: Dict[str, Any] = {
        "unique_primary_ids": int(df[id_field].nunique()) if valid_rows_stored else 0,
    }
    if dataset_type == "events" and valid_rows_stored:
        statistics["event_distribution"] = {str(k): int(v) for k, v in df["event_type"].value_counts().items()}
        statistics["unique_users"] = int(df["user_id"].nunique())
        statistics["unique_sessions"] = int(df["session_id"].nunique())
        statistics["date_min"] = df["event_time"].min().isoformat()
        statistics["date_max"] = df["event_time"].max().isoformat()
    elif dataset_type == "orders" and valid_rows_stored:
        statistics["total_revenue"] = round(float(df["total_amount"].sum()), 2)
        statistics["avg_order_value"] = round(float(df["total_amount"].mean()), 2)
        statistics["unique_customers"] = int(df["user_id"].nunique())
    elif dataset_type == "products" and valid_rows_stored:
        statistics["categories"] = int(df["category"].nunique())
        statistics["avg_price"] = round(float(df["price"].mean()), 2)

    preview_df = df.head(20)
    preview_rows = [
        {str(k): _serialize_preview_value(v) for k, v in row.items()}
        for row in preview_df.to_dict(orient="records")
    ]

    dataset_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    metadata = {
        "dataset_id": dataset_id,
        "dataset_type": dataset_type,
        "filename": sanitize_text(filename, 180),
        "file_size_bytes": len(file_bytes),
        "total_rows_raw": total_rows_raw,
        "valid_rows_stored": valid_rows_stored,
        "dropped_rows": dropped_rows,
        "missing_values": missing_values,
        "duplicate_rows_removed": duplicate_rows_removed,
        "invalid_timestamps_count": invalid_timestamps_count,
        "invalid_reference_rows": invalid_reference_rows,
        "warnings": warnings,
        "columns": [str(c) for c in df.columns],
        "preview_rows": preview_rows,
        "statistics": statistics,
        "status": "preview" if preview_only else "stored",
        "uploaded_by": actor_email,
        "uploaded_at": now,
    }

    if preview_only:
        return metadata

    target_collection = DATASET_COLLECTIONS[dataset_type]
    if replace_existing:
        db[target_collection].delete_many({})
        db[Collections.DATASETS].delete_many({"dataset_type": dataset_type})

    records = _df_to_mongo_records(df, dataset_id)
    bulk_upsert_records(db[target_collection], id_field, records, batch_size=2000)

    db[Collections.DATASETS].insert_one(metadata.copy())
    db[Collections.AUDIT_LOGS].insert_one(
        {
            "log_id": str(uuid.uuid4()),
            "actor_email": actor_email,
            "action": "DATASET_UPLOAD",
            "details": f"Uploaded {dataset_type} ({filename}): {valid_rows_stored} rows stored (replace={replace_existing})",
            "created_at": now,
        }
    )

    # Refresh customer features when interaction/order/user datasets change
    if dataset_type in ("users", "events", "orders"):
        from app.services.analytics import compute_and_store_customer_features
        compute_and_store_customer_features(db)

    return metadata
