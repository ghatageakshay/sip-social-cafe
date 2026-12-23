from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.order import Order, OrderStatus
from app.models.table import CafeTable


class TableRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, table_id: int) -> Optional[CafeTable]:
        return self.db.get(CafeTable, table_id)

    def get_by_qr(self, qr_identifier: str) -> Optional[CafeTable]:
        return self.db.scalar(
            select(CafeTable).where(CafeTable.qr_code_identifier == qr_identifier.strip())
        )

    def get_by_number(self, table_number: str) -> Optional[CafeTable]:
        return self.db.scalar(
            select(CafeTable).where(func.lower(CafeTable.table_number) == table_number.strip().lower())
        )

    def list_all(self) -> list[CafeTable]:
        return list(self.db.scalars(select(CafeTable).order_by(CafeTable.table_number.asc())).all())

    def count_active_orders_by_table(self) -> dict[int, int]:
        active_statuses = [
            OrderStatus.PLACED.value,
            OrderStatus.ACCEPTED.value,
            OrderStatus.PREPARING.value,
            OrderStatus.READY.value,
            OrderStatus.SERVED.value,
        ]
        rows = self.db.execute(
            select(Order.table_id, func.count(Order.id))
            .where(Order.status.in_(active_statuses))
            .group_by(Order.table_id)
        ).all()
        return {row[0]: int(row[1]) for row in rows}

    def create(self, table: CafeTable) -> CafeTable:
        self.db.add(table)
        self.db.commit()
        self.db.refresh(table)
        return table

    def update(self, table: CafeTable) -> CafeTable:
        self.db.commit()
        self.db.refresh(table)
        return table
