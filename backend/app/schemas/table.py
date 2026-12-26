from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class TableCreate(BaseModel):
    table_number: str = Field(..., min_length=1, max_length=30)
    capacity: int = Field(4, ge=1, le=20)
    qr_code_identifier: Optional[str] = Field(None, min_length=3, max_length=64)


class TableUpdate(BaseModel):
    table_number: Optional[str] = Field(None, min_length=1, max_length=30)
    capacity: Optional[int] = Field(None, ge=1, le=20)
    is_active: Optional[bool] = None


class TableResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    table_number: str
    qr_code_identifier: str
    capacity: int
    is_active: bool
    activation_status: str = "IDLE"
    activation_requested_at: Optional[datetime] = None
    activated_at: Optional[datetime] = None
    created_at: datetime
    qr_url: Optional[str] = None
    active_orders_count: int = 0
    current_status: str = "Available"


class QRGenerateResponse(BaseModel):
    table_id: int
    table_number: str
    qr_code_identifier: str
    qr_url: str
    qr_image_base64: str
