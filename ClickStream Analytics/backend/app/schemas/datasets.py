from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

DatasetType = Literal["users", "products", "orders", "order_items", "events", "reviews"]


class DatasetValidationReport(BaseModel):
    dataset_id: str
    dataset_type: DatasetType
    filename: str
    file_size_bytes: int
    total_rows_raw: int
    valid_rows_stored: int
    dropped_rows: int
    missing_values: Dict[str, int] = Field(default_factory=dict)
    duplicate_rows_removed: int = 0
    invalid_timestamps_count: int = 0
    invalid_reference_rows: int = 0
    warnings: List[str] = Field(default_factory=list)
    columns: List[str] = Field(default_factory=list)
    preview_rows: List[Dict[str, Any]] = Field(default_factory=list)
    statistics: Dict[str, Any] = Field(default_factory=dict)
    status: Literal["preview", "stored"] = "stored"
    uploaded_by: Optional[str] = None
    uploaded_at: Optional[datetime] = None


class DatasetListResponse(BaseModel):
    items: List[DatasetValidationReport]
    total: int


class DatasetDetailResponse(BaseModel):
    metadata: DatasetValidationReport
    sample_records: List[Dict[str, Any]]
    collection_count: int
