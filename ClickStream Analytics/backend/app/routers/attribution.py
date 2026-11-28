from typing import Optional
from fastapi import APIRouter, Depends, Query
from pymongo.database import Database

from app.database import get_db
from app.middleware.auth import require_analyst_or_admin
from app.services.attribution_service import (
    get_attribution_by_model,
    get_multi_touch_attribution,
)

router = APIRouter(prefix="/api/attribution", tags=["Attribution Analysis"])


@router.get("/first-touch")
def first_touch_attribution(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Compute First-Touch descriptive attribution across touchpoint types, channels, and campaigns."""
    return get_attribution_by_model(db, "first_touch", start_date=start_date, end_date=end_date)


@router.get("/last-touch")
def last_touch_attribution(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Compute Last-Touch descriptive attribution across touchpoint types, channels, and campaigns."""
    return get_attribution_by_model(db, "last_touch", start_date=start_date, end_date=end_date)


@router.get("/assisted")
def assisted_attribution(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Compute Assisted touchpoint attribution across converting customer journeys."""
    return get_attribution_by_model(db, "assisted", start_date=start_date, end_date=end_date)


@router.get("/multi-touch")
def multi_touch_attribution(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Compute Linear and Position-Based (40/20/40) attribution plus cross-model comparisons."""
    return get_multi_touch_attribution(db, start_date=start_date, end_date=end_date)
