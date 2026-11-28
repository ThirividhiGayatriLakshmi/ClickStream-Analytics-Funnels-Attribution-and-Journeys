from typing import Optional
from fastapi import APIRouter, Depends, Query
from pymongo.database import Database

from app.database import get_db
from app.middleware.auth import require_analyst_or_admin
from app.services.analytics import (
    get_dashboard_events,
    get_dashboard_overview,
    get_dashboard_revenue,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/overview")
def dashboard_overview(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return Executive Overview KPIs, distributions, and recent activity."""
    return get_dashboard_overview(db, start_date=start_date, end_date=end_date)


@router.get("/events")
def dashboard_events(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return time-series event counts, purchase trend, and customer activity."""
    return get_dashboard_events(db, start_date=start_date, end_date=end_date)


@router.get("/revenue")
def dashboard_revenue(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return time-series revenue, order count, and average order value."""
    return get_dashboard_revenue(db, start_date=start_date, end_date=end_date)
