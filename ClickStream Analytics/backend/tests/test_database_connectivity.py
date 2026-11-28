from app.database import init_indexes, ping_db
from app.models.collections import Collections


def test_all_required_collections_indexed(mock_db):
    init_indexes(mock_db)
    expected_collections = [
        Collections.USERS,
        Collections.PRODUCTS,
        Collections.ORDERS,
        Collections.ORDER_ITEMS,
        Collections.EVENTS,
        Collections.REVIEWS,
        Collections.DATASETS,
        Collections.CUSTOMER_FEATURES,
        Collections.CUSTOMER_SEGMENTS,
        Collections.ANALYTICS_RESULTS,
        Collections.RECOMMENDATIONS,
        Collections.AUDIT_LOGS,
        Collections.AUTH_USERS,
    ]
    for col in expected_collections:
        indexes = mock_db[col].index_information()
        assert len(indexes) >= 2, f"Expected indexes on collection {col}"

    assert "event_type_1" in mock_db[Collections.EVENTS].index_information()
    assert "user_id_1_event_time_1" in mock_db[Collections.EVENTS].index_information()
    assert "session_id_1_event_time_1" in mock_db[Collections.EVENTS].index_information()


def test_ping_db_works_with_mock_database(mock_db):
    assert ping_db(mock_db) is True
