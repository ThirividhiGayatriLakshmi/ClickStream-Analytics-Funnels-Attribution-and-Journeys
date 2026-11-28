from fastapi import APIRouter, Depends
from pymongo.database import Database

from app.database import get_db
from app.middleware.auth import require_analyst_or_admin
from app.services.recommendation_service import generate_recommendations

router = APIRouter(prefix="/api/recommendations", tags=["Business Recommendations"])


@router.get("")
def get_recommendations(
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Generate actionable business recommendations computed from MongoDB analytics."""
    return generate_recommendations(db)
