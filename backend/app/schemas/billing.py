from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_serializer

from app.models.billing import PaymentMethod
from app.schemas.order import OrderItemResponse


class BillGenerateRequest(BaseModel):
    discount_amount: float = Field(0.0, ge=0, le=100000)
    tax_rate: Optional[float] = Field(None, ge=0, le=0.5)


class PaymentUpdateRequest(BaseModel):
    payment_method: PaymentMethod


class BillResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bill_number: str
    order_id: int
    order_number: Optional[str] = None
    table_number: Optional[str] = None
    order_status: Optional[str] = None
    subtotal: float
    tax_amount: float
    discount_amount: float
    total_amount: float
    payment_status: str
    payment_method: Optional[str] = None
    generated_at: datetime
    paid_at: Optional[datetime] = None
    items: list[OrderItemResponse] = []

    @field_serializer("subtotal", "tax_amount", "discount_amount", "total_amount")
    def serialize_money(self, value):
        return float(value)
