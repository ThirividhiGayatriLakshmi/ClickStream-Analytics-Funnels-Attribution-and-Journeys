"""MongoDB collection names and analytical domain constants."""


class Collections:
    USERS = "users"
    PRODUCTS = "products"
    ORDERS = "orders"
    ORDER_ITEMS = "order_items"
    EVENTS = "events"
    REVIEWS = "reviews"
    DATASETS = "datasets"
    CUSTOMER_FEATURES = "customer_features"
    CUSTOMER_SEGMENTS = "customer_segments"
    ANALYTICS_RESULTS = "analytics_results"
    RECOMMENDATIONS = "recommendations"
    AUDIT_LOGS = "audit_logs"
    AUTH_USERS = "auth_users"


DATASET_COLLECTIONS = {
    "users": Collections.USERS,
    "products": Collections.PRODUCTS,
    "orders": Collections.ORDERS,
    "order_items": Collections.ORDER_ITEMS,
    "events": Collections.EVENTS,
    "reviews": Collections.REVIEWS,
}

STANDARD_EVENT_TYPES = ("view", "wishlist", "cart", "purchase")

FUNNEL_STAGES = ("view", "wishlist", "cart", "purchase")

SEGMENT_LABELS = (
    "High Value Customer",
    "Potential Customer",
    "Browser",
    "Low Engagement",
)
