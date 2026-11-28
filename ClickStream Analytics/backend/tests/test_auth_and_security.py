from tests.conftest import register_and_get_headers


def test_register_login_and_me(client):
    reg_resp = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Admin",
            "email": "alice@clickstream.io",
            "password": "Password123!",
            "role": "admin",
        },
    )
    assert reg_resp.status_code == 201
    data = reg_resp.json()
    assert data["access_token"]
    assert data["user"]["role"] == "admin"

    # Duplicate email conflict
    dup_resp = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Clone",
            "email": "alice@clickstream.io",
            "password": "Password123!",
            "role": "analyst",
        },
    )
    assert dup_resp.status_code == 409

    # Login success
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "alice@clickstream.io", "password": "Password123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]

    # Wrong password
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alice@clickstream.io", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # /me endpoint and security headers
    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "alice@clickstream.io"
    assert me_resp.headers["X-Content-Type-Options"] == "nosniff"
    assert me_resp.headers["X-Frame-Options"] == "DENY"


def test_protected_routes_require_valid_jwt(client):
    assert client.get("/api/dashboard/overview").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code == 401


def test_rbac_analyst_cannot_delete_dataset(client):
    admin_headers = register_and_get_headers(client, "admin_rbac@test.io", role="admin")
    analyst_headers = register_and_get_headers(client, "analyst_rbac@test.io", role="analyst")

    csv_content = "user_id,name,email,registration_date,location\nu1,User One,u1@test.com,2026-01-01,NYC\n"
    upload_resp = client.post(
        "/api/datasets/upload",
        headers=admin_headers,
        data={"dataset_type": "users", "replace_existing": "false", "preview_only": "false"},
        files={"file": ("users.csv", csv_content.encode("utf-8"), "text/csv")},
    )
    assert upload_resp.status_code == 201
    dataset_id = upload_resp.json()["dataset_id"]

    # Analyst forbidden from deleting
    del_analyst = client.delete(f"/api/datasets/{dataset_id}", headers=analyst_headers)
    assert del_analyst.status_code == 403

    # Admin allowed
    del_admin = client.delete(f"/api/datasets/{dataset_id}", headers=admin_headers)
    assert del_admin.status_code == 200
    assert del_admin.json()["deleted_records"] == 1
