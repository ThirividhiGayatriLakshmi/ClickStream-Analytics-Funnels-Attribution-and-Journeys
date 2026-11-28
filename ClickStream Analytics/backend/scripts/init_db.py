"""Initialize MongoDB collections, indexes, and an optional default admin account."""
import os
import sys
import uuid
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database import get_db, init_indexes, ping_db
from app.models.collections import Collections
from app.utils.security import hash_password


def main():
    db = get_db()
    if not ping_db(db):
        raise SystemExit("ERROR: Could not connect to MongoDB. Check MONGODB_URI in backend/.env.")

    init_indexes(db)
    admin_email = os.getenv("DEFAULT_ADMIN_EMAIL", "admin@clickstream.io").lower().strip()
    admin_password = os.getenv("DEFAULT_ADMIN_PASSWORD", "Admin@12345")

    if not db[Collections.AUTH_USERS].find_one({"email": admin_email}):
        db[Collections.AUTH_USERS].insert_one(
            {
                "user_account_id": str(uuid.uuid4()),
                "full_name": "Platform Administrator",
                "email": admin_email,
                "password_hash": hash_password(admin_password),
                "role": "admin",
                "created_at": datetime.now(timezone.utc),
            }
        )
        print(f"Created default admin account: {admin_email}")
    else:
        print(f"Admin account already exists: {admin_email}")

    print(f"MongoDB '{db.name}' initialized successfully.")


if __name__ == "__main__":
    main()
