import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.database import get_db
from app.middleware.auth import get_current_user
from app.models.collections import Collections
from app.schemas.auth import (
    TokenResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)
from app.utils.security import create_access_token, hash_password, sanitize_text, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _record_audit(db: Database, actor_email: str, action: str, details: str) -> None:
    db[Collections.AUDIT_LOGS].insert_one(
        {
            "log_id": str(uuid.uuid4()),
            "actor_email": actor_email,
            "action": action,
            "details": details,
            "created_at": datetime.now(timezone.utc),
        }
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserRegisterRequest, db: Database = Depends(get_db)):
    """Register a new administrator or analyst account and return a JWT token."""
    email = payload.email.lower().strip()
    existing = db[Collections.AUTH_USERS].find_one({"email": email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    now = datetime.now(timezone.utc)
    user_doc = {
        "user_account_id": str(uuid.uuid4()),
        "full_name": sanitize_text(payload.full_name, max_length=100),
        "email": email,
        "password_hash": hash_password(payload.password),
        "role": payload.role,
        "created_at": now,
    }
    db[Collections.AUTH_USERS].insert_one(user_doc)
    _record_audit(db, email, "USER_REGISTER", f"Registered user with role '{payload.role}'")

    token = create_access_token({"sub": user_doc["user_account_id"], "role": user_doc["role"]})
    user_out = UserResponse(
        user_account_id=user_doc["user_account_id"],
        full_name=user_doc["full_name"],
        email=user_doc["email"],
        role=user_doc["role"],
        created_at=user_doc["created_at"],
    )
    return TokenResponse(access_token=token, user=user_out)


@router.post("/login", response_model=TokenResponse)
def login_user(payload: UserLoginRequest, db: Database = Depends(get_db)):
    """Authenticate an administrator or analyst and return a JWT token."""
    email = payload.email.lower().strip()
    user_doc = db[Collections.AUTH_USERS].find_one({"email": email})
    if not user_doc or not verify_password(payload.password, user_doc.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    _record_audit(db, email, "USER_LOGIN", "User authenticated successfully")
    token = create_access_token({"sub": user_doc["user_account_id"], "role": user_doc["role"]})
    user_out = UserResponse(
        user_account_id=user_doc["user_account_id"],
        full_name=user_doc["full_name"],
        email=user_doc["email"],
        role=user_doc["role"],
        created_at=user_doc["created_at"],
    )
    return TokenResponse(access_token=token, user=user_out)


@router.get("/me", response_model=UserResponse)
def get_me(current_user: dict = Depends(get_current_user)):
    """Return the currently authenticated user profile."""
    return UserResponse(**current_user)
