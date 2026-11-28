from typing import Literal, Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from pymongo.database import Database

from app.database import get_db
from app.middleware.auth import require_analyst_or_admin
from app.services.segmentation_service import (
    get_segmentation_overview,
    get_segmented_customers,
    run_segmentation,
)

router = APIRouter(prefix="/api/segmentation", tags=["Customer Segmentation"])


class SegmentationRunRequest(BaseModel):
    method: Literal["behavioral", "kmeans"] = "behavioral"
    n_clusters: int = Field(default=4, ge=2, le=6)


@router.post("/run")
def execute_segmentation(
    payload: SegmentationRunRequest,
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Run behavioral or K-Means customer segmentation and calculate validation metrics."""
    return run_segmentation(db, method=payload.method, n_clusters=payload.n_clusters)


@router.get("/overview")
def segmentation_overview(
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return customer segment distribution, characteristics, and cluster validation status."""
    return get_segmentation_overview(db)


@router.get("/customers")
def segmentation_customers(
    segment: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    sort_by: str = Query("total_spending"),
    sort_order: str = Query("desc"),
    skip: int = Query(0, ge=0),
    limit: int = Query(25, ge=1, le=200),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Return paginated, filterable, and sortable customer-level segmentation records."""
    return get_segmented_customers(
        db,
        segment=segment,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        skip=skip,
        limit=limit,
    )
