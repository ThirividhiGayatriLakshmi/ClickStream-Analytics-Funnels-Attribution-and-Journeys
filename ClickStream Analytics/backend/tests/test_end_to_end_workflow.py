from tests.conftest import register_and_get_headers


def test_full_end_to_end_workflow(client):
    admin_headers = register_and_get_headers(client, "e2e_admin@test.io", role="admin")
    analyst_headers = register_and_get_headers(client, "e2e_analyst@test.io", role="analyst")

    events_csv = (
        "event_id,user_id,product_id,event_type,event_time,session_id,traffic_source,campaign\n"
        "ev1,user_100,prod_1,view,2026-02-01T10:00:00Z,sess_1,google,brand\n"
        "ev2,user_100,prod_1,cart,2026-02-01T10:03:00Z,sess_1,google,brand\n"
        "ev3,user_100,prod_1,purchase,2026-02-01T10:06:00Z,sess_1,google,brand\n"
        "ev4,user_101,prod_2,view,2026-02-01T11:00:00Z,sess_2,email,newsletter\n"
    )
    upload = client.post(
        "/api/datasets/upload",
        headers=admin_headers,
        data={"dataset_type": "events"},
        files={"file": ("events.csv", events_csv.encode("utf-8"), "text/csv")},
    )
    assert upload.status_code == 201
    dataset_id = upload.json()["dataset_id"]

    # Analyst accesses all analytical endpoints
    assert client.get("/api/datasets", headers=analyst_headers).status_code == 200
    assert client.get(f"/api/datasets/{dataset_id}", headers=analyst_headers).status_code == 200
    assert client.get("/api/dashboard/overview", headers=analyst_headers).status_code == 200
    assert client.get("/api/dashboard/events", headers=analyst_headers).status_code == 200
    assert client.get("/api/dashboard/revenue", headers=analyst_headers).status_code == 200
    assert client.get("/api/funnel/overview", headers=analyst_headers).status_code == 200
    assert client.get("/api/funnel/sequential", headers=analyst_headers).status_code == 200
    assert client.get("/api/funnel/dropoffs", headers=analyst_headers).status_code == 200
    assert client.get("/api/journeys/top-paths", headers=analyst_headers).status_code == 200
    assert client.get("/api/journeys/transitions", headers=analyst_headers).status_code == 200
    assert client.get("/api/journeys/user_100", headers=analyst_headers).status_code == 200
    assert client.get("/api/attribution/first-touch", headers=analyst_headers).status_code == 200
    assert client.get("/api/attribution/last-touch", headers=analyst_headers).status_code == 200
    assert client.get("/api/attribution/assisted", headers=analyst_headers).status_code == 200
    assert client.get("/api/attribution/multi-touch", headers=analyst_headers).status_code == 200
    assert client.get("/api/segmentation/overview", headers=analyst_headers).status_code == 200
    assert client.get("/api/segmentation/customers", headers=analyst_headers).status_code == 200
    assert client.get("/api/recommendations", headers=analyst_headers).status_code == 200

    # Analyst cannot delete; Admin can
    assert client.delete(f"/api/datasets/{dataset_id}", headers=analyst_headers).status_code == 403
    assert client.delete(f"/api/datasets/{dataset_id}", headers=admin_headers).status_code == 200
