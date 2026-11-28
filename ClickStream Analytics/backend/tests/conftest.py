import mongomock
import pytest
from fastapi.testclient import TestClient

from app.database import get_db, init_indexes
from app.main import app


@pytest.fixture()
def mock_db():
    client = mongomock.MongoClient()
    db = client["clickstream_analytics_test"]
    init_indexes(db)
    return db


@pytest.fixture()
def client(mock_db):
    def override_get_db():
        return mock_db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def register_and_get_headers(client: TestClient, email: str, role: str = "admin", full_name: str = "Test User"):
    resp = client.post(
        "/api/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "StrongPassword123!",
            "role": role,
        },
    )
    assert resp.status_code == 201, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
