from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.billing import Bill, PaymentStatus
from app.models.order import Order


class BillingRepository:
    def __init__(self, db: Session):
        self.db = db

    def _base_query(self):
        return select(Bill).options(
            joinedload(Bill.order).joinedload(Order.table),
            joinedload(Bill.order).joinedload(Order.items),
        )

    def get_by_id(self, bill_id: int) -> Optional[Bill]:
        return self.db.scalar(self._base_query().where(Bill.id == bill_id))

    def get_by_order_id(self, order_id: int) -> Optional[Bill]:
        return self.db.scalar(self._base_query().where(Bill.order_id == order_id))

    def list_all(self, payment_status: Optional[str] = None) -> list[Bill]:
        stmt = self._base_query()
        if payment_status:
            stmt = stmt.where(Bill.payment_status == payment_status.upper())
        stmt = stmt.order_by(Bill.generated_at.desc(), Bill.id.desc())
        return list(self.db.scalars(stmt).unique().all())

    def next_bill_number(self) -> str:
        max_id = self.db.scalar(select(func.max(Bill.id))) or 0
        today = datetime.now(timezone.utc).strftime("%y%m%d")
        return f"BILL-{today}-{max_id + 1:04d}"

    def total_paid_revenue(self) -> float:
        total = self.db.scalar(
            select(func.coalesce(func.sum(Bill.total_amount), 0)).where(
                Bill.payment_status == PaymentStatus.PAID.value
            )
        )
        return float(total or 0)

    def create(self, bill: Bill) -> Bill:
        self.db.add(bill)
        self.db.commit()
        return self.get_by_id(bill.id)

    def commit_and_reload(self, bill_id: int) -> Bill:
        self.db.commit()
        return self.get_by_id(bill_id)
