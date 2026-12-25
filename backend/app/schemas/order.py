from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field, field_serializer


class OrderItemCreate(BaseModel):
    menu_item_id: int
    quantity: int = Field(..., ge=1, le=50)
    customization: Optional[dict[str, Any]] = None
    special_instructions: Optional[str] = Field(None, max_length=300)


class OrderCreate(BaseModel):
    qr_identifier: str = Field(..., min_length=2, max_length=64)
    items: list[OrderItemCreate] = Field(..., min_length=1)
    special_instructions: Optional[str] = Field(None, max_length=500)
    client_request_id: Optional[str] = Field(None, max_length=64)


class RejectOrderRequest(BaseModel):
    reason: str = Field(..., min_length=2, max_length=300)


class StaffAssignmentRequest(BaseModel):
    staff_id: Optional[int] = Field(None, ge=1)
    auto_assign: bool = False


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    menu_item_id: Optional[int] = None
    item_name: str
    unit_price: float
    quantity: int
    total_price: float
    customization: Optional[dict[str, Any]] = None
    special_instructions: Optional[str] = None

    @field_serializer("unit_price", "total_price")
    def serialize_money(self, value):
        return float(value)


class OrderStatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    previous_status: Optional[str] = None
    new_status: str
    changed_by: Optional[int] = None
    actor_name: Optional[str] = None
    changed_at: datetime
    remarks: Optional[str] = None


class OrderBillSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bill_number: str
    subtotal: float
    tax_amount: float
    discount_amount: float
    total_amount: float
    payment_status: str
    payment_method: Optional[str] = None
    generated_at: datetime
    paid_at: Optional[datetime] = None

    @field_serializer("subtotal", "tax_amount", "discount_amount", "total_amount")
    def serialize_money(self, value):
        return float(value)


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_number: str
    table_id: int
    table_number: Optional[str] = None
    qr_identifier: Optional[str] = None
    status: str
    subtotal: float
    tax_amount: float
    total_amount: float
    special_instructions: Optional[str] = None
    rejection_reason: Optional[str] = None
    bill_requested: bool
    bill_requested_at: Optional[datetime] = None
    accepted_at: Optional[datetime] = None
    preparing_at: Optional[datetime] = None
    ready_at: Optional[datetime] = None
    served_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    items: list[OrderItemResponse] = []
    history: list[OrderStatusHistoryResponse] = []
    assigned_staff_id: Optional[int] = None
    assigned_staff_name: Optional[str] = None
    bill: Optional[OrderBillSummary] = None

    @field_serializer("subtotal", "tax_amount", "total_amount")
    def serialize_money(self, value):
        return float(value)
