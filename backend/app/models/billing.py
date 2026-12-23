from datetime import datetime, timezone
from decimal import Decimal
from enum import Enum
from typing import Optional

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class PaymentStatus(str, Enum):
    UNPAID = "UNPAID"
    PAID = "PAID"


class PaymentMethod(str, Enum):
    CASH = "CASH"
    COUNTER = "COUNTER"
    ONLINE = "ONLINE"


class Bill(Base):
    __tablename__ = "bills"
    __table_args__ = (
        CheckConstraint("subtotal >= 0", name="ck_bills_subtotal_non_negative"),
        CheckConstraint("tax_amount >= 0", name="ck_bills_tax_non_negative"),
        CheckConstraint("discount_amount >= 0", name="ck_bills_discount_non_negative"),
        CheckConstraint("total_amount >= 0", name="ck_bills_total_non_negative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    bill_number: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    order_id: Mapped[int] = mapped_column(
        ForeignKey("orders.id", ondelete="RESTRICT"), unique=True, nullable=False, index=True
    )
    subtotal: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    tax_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    payment_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=PaymentStatus.UNPAID.value, index=True
    )
    payment_method: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    order: Mapped["Order"] = relationship(back_populates="bill")
