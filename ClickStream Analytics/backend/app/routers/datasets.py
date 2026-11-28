import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pymongo import DESCENDING
from pymongo.database import Database

from app.config import get_settings
from app.database import get_db
from app.middleware.auth import require_admin, require_analyst_or_admin
from app.models.collections import Collections, DATASET_COLLECTIONS
from app.schemas.datasets import (
    DatasetDetailResponse,
    DatasetListResponse,
    DatasetType,
    DatasetValidationReport,
)
from app.services.preprocessing import process_and_store_csv

router = APIRouter(prefix="/api/datasets", tags=["Datasets"])


@router.post("/upload", response_model=DatasetValidationReport, status_code=status.HTTP_201_CREATED)
async def upload_dataset(
    dataset_type: DatasetType = Form(...),
    replace_existing: bool = Form(False),
    preview_only: bool = Form(False),
    file: UploadFile = File(...),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Upload, validate, preprocess, and store (or preview) a clickstream CSV dataset."""
    settings = get_settings()
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .csv files are accepted.",
        )

    content = await file.read()
    if len(content) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_size_mb} MB.",
        )

    report = process_and_store_csv(
        db=db,
        file_bytes=content,
        filename=file.filename,
        dataset_type=dataset_type,
        actor_email=current_user["email"],
        replace_existing=replace_existing,
        preview_only=preview_only,
    )
    return DatasetValidationReport(**report)


@router.get("", response_model=DatasetListResponse)
def list_datasets(
    dataset_type: str | None = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """List uploaded dataset history and preprocessing statistics."""
    query = {}
    if dataset_type:
        query["dataset_type"] = dataset_type

    total = db[Collections.DATASETS].count_documents(query)
    docs = list(
        db[Collections.DATASETS]
        .find(query, {"_id": 0})
        .sort("uploaded_at", DESCENDING)
        .skip(skip)
        .limit(limit)
    )
    return DatasetListResponse(
        items=[DatasetValidationReport(**d) for d in docs],
        total=total,
    )


@router.get("/{dataset_id}", response_model=DatasetDetailResponse)
def get_dataset_detail(
    dataset_id: str,
    current_user: dict = Depends(require_analyst_or_admin),
    db: Database = Depends(get_db),
):
    """Retrieve dataset metadata, validation statistics, and sample stored records."""
    meta = db[Collections.DATASETS].find_one({"dataset_id": dataset_id}, {"_id": 0})
    if not meta:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found.")

    collection_name = DATASET_COLLECTIONS[meta["dataset_type"]]
    sample = list(
        db[collection_name]
        .find({"dataset_id": dataset_id}, {"_id": 0})
        .limit(25)
    )
    collection_count = db[collection_name].count_documents({"dataset_id": dataset_id})

    return DatasetDetailResponse(
        metadata=DatasetValidationReport(**meta),
        sample_records=sample,
        collection_count=collection_count,
    )


@router.delete("/{dataset_id}", status_code=status.HTTP_200_OK)
def delete_dataset(
    dataset_id: str,
    confirm: bool = Query(True),
    current_user: dict = Depends(require_admin),
    db: Database = Depends(get_db),
):
    """Delete an uploaded dataset and its stored MongoDB records (Admin only)."""
    if not confirm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset deletion must be explicitly confirmed.",
        )

    meta = db[Collections.DATASETS].find_one({"dataset_id": dataset_id})
    if not meta:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found.")

    collection_name = DATASET_COLLECTIONS[meta["dataset_type"]]
    deleted_records = db[collection_name].delete_many({"dataset_id": dataset_id}).deleted_count
    db[Collections.DATASETS].delete_one({"dataset_id": dataset_id})
    db[Collections.AUDIT_LOGS].insert_one(
        {
            "log_id": str(uuid.uuid4()),
            "actor_email": current_user["email"],
            "action": "DATASET_DELETE",
            "details": f"Deleted dataset {dataset_id} ({meta['dataset_type']}): {deleted_records} records removed",
            "created_at": datetime.now(timezone.utc),
        }
    )

    if meta["dataset_type"] in ("users", "events", "orders"):
        from app.services.analytics import compute_and_store_customer_features
        compute_and_store_customer_features(db)

    return {
        "message": "Dataset deleted successfully.",
        "dataset_id": dataset_id,
        "dataset_type": meta["dataset_type"],
        "deleted_records": deleted_records,
    }
