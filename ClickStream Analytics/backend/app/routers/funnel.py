from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from pymongo.database import Database

from app.database import get_db
from app.middleware.auth import require_analyst_or_admin
from app.services.funnel_service import (
    _fetch_filtered_events_df,
    compute_sequential_funnel,
    get_funnel_dropoffs,
    get_funnel_overview,
)

router = APIRouter(prefix="/api/funnel", tags=["Funnel Analysis"])


@router.get("/overview")
def funnel_overview(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    traffic_source: Optional[str] = Query(None),
    campaign: Optional[str] = Query(None),
    event_types: Optional[List[str]] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return both independent participation and sequential funnel progression."""
    return get_funnel_overview(
        db,
        start_date=start_date,
        end_date=end_date,
        traffic_source=traffic_source,
        campaign=campaign,
        event_types=event_types,
    )


@router.get("/sequential")
def funnel_sequential(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    traffic_source: Optional[str] = Query(None),
    campaign: Optional[str] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return strictly chronological sequential funnel stages and pairwise transitions."""
    df = _fetch_filtered_events_df(db, start_date, end_date, traffic_source, campaign)
    return compute_sequential_funnel(df)


@router.get("/dropoffs")
def funnel_dropoffs(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    traffic_source: Optional[str] = Query(None),
    campaign: Optional[str] = Query(None),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return stage-to-stage drop-off rates and conversion bottlenecks."""
    return get_funnel_dropoffs(
        db,
        start_date=start_date,
        end_date=end_date,
        traffic_source=traffic_source,
        campaign=campaign,
    )
