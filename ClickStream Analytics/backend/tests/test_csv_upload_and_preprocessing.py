from app.models.collections import Collections
from tests.conftest import register_and_get_headers


def test_upload_all_six_dataset_types_and_cleaning(client, mock_db):
    headers = register_and_get_headers(client, "uploader@test.io", role="admin")

    users_csv = (
        "user_id,name,email,registration_date,location\n"
        "u1,Alice,ALICE@EXAMPLE.COM,2026-01-01,NYC\n"
        "u1,Alice Duplicate,alice@example.com,2026-01-01,NYC\n"
        "u2,,bob@example.com,2026-01-02,LA\n"
        "u3,Cara,cara@example.com,invalid-date,Chicago\n"
    )
    r_users = client.post(
        "/api/datasets/upload",
        headers=headers,
        data={"dataset_type": "users"},
        files={"file": ("users.csv", users_csv.encode("utf-8"), "text/csv")},
    )
    assert r_users.status_code == 201
    u_report = r_users.json()
    assert u_report["total_rows_raw"] == 4
    assert u_report["duplicate_rows_removed"] == 1
    assert u_report["invalid_timestamps_count"] == 1
    assert u_report["valid_rows_stored"] == 2
    assert mock_db[Collections.USERS].count_documents({}) == 2

    products_csv = "product_id,category,product_name,price\np1,Electronics,Headphones,99.50\np2,Home,Lamp,45.00\n"
    assert (
        client.post(
            "/api/datasets/upload",
            headers=headers,
            data={"dataset_type": "products"},
            files={"file": ("products.csv", products_csv.encode("utf-8"), "text/csv")},
        ).status_code
        == 201
    )

    orders_csv = "order_id,user_id,order_date,total_amount,order_status\no1,u1,2026-01-05,99.50,completed\n"
    assert (
        client.post(
            "/api/datasets/upload",
            headers=headers,
            data={"dataset_type": "orders"},
            files={"file": ("orders.csv", orders_csv.encode("utf-8"), "text/csv")},
        ).status_code
        == 201
    )

    items_csv = "order_id,product_id,quantity,price\no1,p1,1,99.50\n"
    assert (
        client.post(
            "/api/datasets/upload",
            headers=headers,
            data={"dataset_type": "order_items"},
            files={"file": ("order_items.csv", items_csv.encode("utf-8"), "text/csv")},
        ).status_code
        == 201
    )

    events_csv = (
        "event_id,user_id,product_id,event_type,event_time,session_id,traffic_source,campaign\n"
        "e1,u1,p1,Product View,2026-01-05T10:00:00Z,s1,google,winter\n"
        "e2,u1,p1,Add to Cart,2026-01-05T10:05:00Z,s1,google,winter\n"
        "e3,u1,p1,purchase,2026-01-05T10:10:00Z,s1,google,winter\n"
    )
    r_events = client.post(
        "/api/datasets/upload",
        headers=headers,
        data={"dataset_type": "events"},
        files={"file": ("events.csv", events_csv.encode("utf-8"), "text/csv")},
    )
    assert r_events.status_code == 201
    assert r_events.json()["statistics"]["event_distribution"] == {"view": 1, "cart": 1, "purchase": 1}

    reviews_csv = "review_id,user_id,product_id,rating\nrev1,u1,p1,5\n"
    assert (
        client.post(
            "/api/datasets/upload",
            headers=headers,
            data={"dataset_type": "reviews"},
            files={"file": ("reviews.csv", reviews_csv.encode("utf-8"), "text/csv")},
        ).status_code
        == 201
    )


def test_invalid_datasets_and_preview_mode(client, mock_db):
    headers = register_and_get_headers(client, "validator@test.io", role="analyst")

    # Missing required columns
    bad_csv = "user_id,name\nu1,Alice\n"
    resp = client.post(
        "/api/datasets/upload",
        headers=headers,
        data={"dataset_type": "users"},
        files={"file": ("users.csv", bad_csv.encode("utf-8"), "text/csv")},
    )
    assert resp.status_code == 422

    # Non-CSV file rejected
    resp_txt = client.post(
        "/api/datasets/upload",
        headers=headers,
        data={"dataset_type": "users"},
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert resp_txt.status_code == 400

    # Preview mode does not persist to MongoDB
    valid_csv = "product_id,category,product_name,price\np1,Tech,Mouse,25.0\n"
    prev_resp = client.post(
        "/api/datasets/upload",
        headers=headers,
        data={"dataset_type": "products", "preview_only": "true"},
        files={"file": ("products.csv", valid_csv.encode("utf-8"), "text/csv")},
    )
    assert prev_resp.status_code == 201
    assert prev_resp.json()["status"] == "preview"
    assert mock_db[Collections.PRODUCTS].count_documents({}) == 0
