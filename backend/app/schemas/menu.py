from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field, field_serializer


class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    description: str = ""
    sort_order: int = 0


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    sort_order: int
    is_active: bool


class MenuItemCreate(BaseModel):
    category_id: int
    name: str = Field(..., min_length=2, max_length=120)
    description: str = ""
    price: float = Field(..., gt=0, le=100000)
    image_url: Optional[str] = None
    is_available: bool = True
    is_veg: bool = True
    prep_time_minutes: int = Field(10, ge=1, le=120)
    customization_options: Optional[list[dict[str, Any]]] = None


class MenuItemUpdate(BaseModel):
    category_id: Optional[int] = None
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    description: Optional[str] = None
    price: Optional[float] = Field(None, gt=0, le=100000)
    image_url: Optional[str] = None
    is_available: Optional[bool] = None
    is_veg: Optional[bool] = None
    prep_time_minutes: Optional[int] = Field(None, ge=1, le=120)
    customization_options: Optional[list[dict[str, Any]]] = None


class MenuItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    category_id: int
    category_name: Optional[str] = None
    name: str
    description: str
    price: float
    image_url: Optional[str] = None
    is_available: bool
    is_veg: bool
    prep_time_minutes: int
    customization_options: Optional[list[dict[str, Any]]] = None
    created_at: datetime
    updated_at: datetime

    @field_serializer("price")
    def serialize_price(self, value):
        return float(value)
