import logging
from typing import Any, Dict, List, Optional
import certifi
from pymongo import ASCENDING, DESCENDING, MongoClient, UpdateOne
from pymongo.database import Database
from pymongo.errors import PyMongoError

from app.config import get_settings
from app.models.collections import Collections

logger = logging.getLogger("clickstream.database")

_client: Optional[MongoClient] = None


def get_mongo_client() -> MongoClient:
    """Return a singleton PyMongo client configured from environment settings."""
    global _client
    if _client is None:
        settings = get_settings()
        client_kwargs: Dict[str, Any] = {
            "serverSelectionTimeoutMS": 5000,
            "connectTimeoutMS": 5000,
        }
        if settings.mongodb_uri.startswith("mongodb+srv://"):
            client_kwargs["tlsCAFile"] = certifi.where()
        _client = MongoClient(settings.mongodb_uri, **client_kwargs)
    return _client


def close_mongo_client() -> None:
    """Close the global MongoDB client cleanly on shutdown."""
    global _client
    if _client is not None:
        _client.close()
        _client = None


def get_db() -> Database:
    """FastAPI dependency returning the configured MongoDB database."""
    settings = get_settings()
    client = get_mongo_client()
    return client[settings.mongodb_db_name]


def ping_db(db: Optional[Database] = None) -> bool:
    """Verify MongoDB connectivity via the ping command."""
    try:
        target = db if db is not None else get_db()
        target.command("ping")
        return True
    except PyMongoError as exc:
        logger.warning("MongoDB ping failed: %s", exc)
        return False


def init_indexes(db: Database) -> None:
    """Create indexes across all 12 clickstream collections plus auth_users."""
    # Auth users
    db[Collections.AUTH_USERS].create_index([("email", ASCENDING)], unique=True)
    db[Collections.AUTH_USERS].create_index([("user_account_id", ASCENDING)], unique=True)

    # 1. users
    db[Collections.USERS].create_index([("user_id", ASCENDING)], unique=True)
    db[Collections.USERS].create_index([("registration_date", ASCENDING)])

    # 2. products
    db[Collections.PRODUCTS].create_index([("product_id", ASCENDING)], unique=True)
    db[Collections.PRODUCTS].create_index([("category", ASCENDING)])

    # 3. orders
    db[Collections.ORDERS].create_index([("order_id", ASCENDING)], unique=True)
    db[Collections.ORDERS].create_index([("user_id", ASCENDING)])
    db[Collections.ORDERS].create_index([("order_date", ASCENDING)])
    db[Collections.ORDERS].create_index([("order_status", ASCENDING)])

    # 4. order_items
    db[Collections.ORDER_ITEMS].create_index([("order_item_id", ASCENDING)], unique=True)
    db[Collections.ORDER_ITEMS].create_index([("order_id", ASCENDING)])
    db[Collections.ORDER_ITEMS].create_index([("product_id", ASCENDING)])

    # 5. events (critical analytical indexes)
    db[Collections.EVENTS].create_index([("event_id", ASCENDING)], unique=True)
    db[Collections.EVENTS].create_index([("user_id", ASCENDING), ("event_time", ASCENDING)])
    db[Collections.EVENTS].create_index([("event_type", ASCENDING)])
    db[Collections.EVENTS].create_index([("event_time", ASCENDING)])
    db[Collections.EVENTS].create_index([("session_id", ASCENDING), ("event_time", ASCENDING)])
    db[Collections.EVENTS].create_index([("product_id", ASCENDING)])
    db[Collections.EVENTS].create_index([("traffic_source", ASCENDING)])
    db[Collections.EVENTS].create_index([("campaign", ASCENDING)])

    # 6. reviews
    db[Collections.REVIEWS].create_index([("review_id", ASCENDING)], unique=True)
    db[Collections.REVIEWS].create_index([("user_id", ASCENDING)])
    db[Collections.REVIEWS].create_index([("product_id", ASCENDING)])

    # 7. datasets
    db[Collections.DATASETS].create_index([("dataset_id", ASCENDING)], unique=True)
    db[Collections.DATASETS].create_index([("dataset_type", ASCENDING), ("uploaded_at", DESCENDING)])

    # 8. customer_features
    db[Collections.CUSTOMER_FEATURES].create_index([("user_id", ASCENDING)], unique=True)

    # 9. customer_segments
    db[Collections.CUSTOMER_SEGMENTS].create_index([("user_id", ASCENDING)], unique=True)
    db[Collections.CUSTOMER_SEGMENTS].create_index([("segment", ASCENDING)])

    # 10. analytics_results
    db[Collections.ANALYTICS_RESULTS].create_index([("result_type", ASCENDING), ("computed_at", DESCENDING)])

    # 11. recommendations
    db[Collections.RECOMMENDATIONS].create_index([("recommendation_id", ASCENDING)], unique=True)
    db[Collections.RECOMMENDATIONS].create_index([("priority", ASCENDING)])

    # 12. audit_logs
    db[Collections.AUDIT_LOGS].create_index([("created_at", DESCENDING)])
    db[Collections.AUDIT_LOGS].create_index([("actor_email", ASCENDING)])

    logger.info("MongoDB indexes initialized for database '%s'", db.name)


def bulk_upsert_records(collection, id_field: str, records: List[Dict[str, Any]], batch_size: int = 2000) -> None:
    """Upsert records in batches by id_field, with safe fallback for mongomock compatibility."""
    for i in range(0, len(records), batch_size):
        batch = records[i : i + batch_size]
        if not batch:
            continue
        ops = [UpdateOne({id_field: rec[id_field]}, {"$set": rec}, upsert=True) for rec in batch]
        try:
            collection.bulk_write(ops, ordered=False)
        except TypeError:
            # Fallback for mongomock when paired with newer pymongo versions
            for rec in batch:
                collection.update_one({id_field: rec[id_field]}, {"$set": rec}, upsert=True)
