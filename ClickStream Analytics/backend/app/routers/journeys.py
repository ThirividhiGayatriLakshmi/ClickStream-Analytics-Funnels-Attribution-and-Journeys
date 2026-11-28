from typing import Optional
from fastapi import APIRouter, Depends, Query
from pymongo.database import Database

from app.database import get_db
from app.middleware.auth import require_analyst_or_admin
from app.services.journey_service import (
    get_event_transitions,
    get_top_paths,
    get_user_journey,
)

router = APIRouter(prefix="/api/journeys", tags=["Customer Journeys"])


@router.get("/top-paths")
def top_navigation_paths(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    event_type: Optional[str] = Query(None),
    purchased_only: Optional[bool] = Query(None),
    limit: int = Query(15, ge=1, le=50),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return frequently observed session navigation paths and average events before purchase."""
    return get_top_paths(
        db,
        start_date=start_date,
        end_date=end_date,
        event_type=event_type,
        purchased_only=purchased_only,
        limit=limit,
    )


@router.get("/transitions")
def journey_transitions(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    purchased_only: Optional[bool] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return stage-to-stage transition counts for Sankey and flow visualizations."""
    return get_event_transitions(
        db,
        start_date=start_date,
        end_date=end_date,
        purchased_only=purchased_only,
    )


@router.get("/{user_id}")
def customer_journey(
    user_id: str,
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    event_type: Optional[str] = Query(None),
    purchased_only: Optional[bool] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Reconstruct chronological event sequence and session history for a specific customer."""
    return get_user_journey(
        db,
        user_id=user_id,
        start_date=start_date,
        end_date=end_date,
        event_type=event_type,
        purchased_only=purchased_only,
    )
