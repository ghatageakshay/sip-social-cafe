from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CafeSettings(Base):
    __tablename__ = "cafe_settings"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    cafe_name: Mapped[str] = mapped_column(String(120), nullable=False, default="SIP & SOCIAL")
    receipt_title: Mapped[str] = mapped_column(String(80), nullable=False, default="SALES RECEIPT")
    gstin: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    tax_label: Mapped[str] = mapped_column(String(40), nullable=False, default="GST")
    footer_line_1: Mapped[str] = mapped_column(
        String(200), nullable=False, default="Thank you for dining with us."
    )
    footer_line_2: Mapped[Optional[str]] = mapped_column(
        String(200), nullable=True, default="SIP | SOCIALIZE | SAVOUR"
    )
    show_bill_number: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    show_gstin: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    show_payment_method: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
