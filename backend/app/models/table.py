from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class CafeTable(Base):
    __tablename__ = "cafe_tables"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    table_number: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    qr_code_identifier: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    orders: Mapped[list["Order"]] = relationship(back_populates="table")
