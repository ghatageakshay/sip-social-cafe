from datetime import date, datetime, time, timezone
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.order import Order, OrderItem, OrderStaffAssignment, OrderStatus, OrderStatusHistory


class OrderRepository:
    def __init__(self, db: Session):
        self.db = db

    def _base_query(self):
        return select(Order).options(
            joinedload(Order.table),
            joinedload(Order.items),
            joinedload(Order.history).joinedload(OrderStatusHistory.actor),
            joinedload(Order.bill),
            joinedload(Order.staff_assignment).joinedload(OrderStaffAssignment.staff),
        )

    def get_by_id(self, order_id: int) -> Optional[Order]:
        return self.db.scalar(self._base_query().where(Order.id == order_id))

    def get_by_order_number(self, order_number: str) -> Optional[Order]:
        return self.db.scalar(self._base_query().where(Order.order_number == order_number.strip()))

    def get_by_client_request_id(self, client_request_id: str) -> Optional[Order]:
        return self.db.scalar(
            self._base_query().where(Order.client_request_id == client_request_id.strip())
        )

    def list_orders(
        self,
        statuses: Optional[list[str]] = None,
        table_id: Optional[int] = None,
        on_date: Optional[date] = None,
        limit: int = 200,
    ) -> list[Order]:
        stmt = self._base_query()
        if statuses:
            stmt = stmt.where(Order.status.in_(statuses))
        if table_id is not None:
            stmt = stmt.where(Order.table_id == table_id)
        if on_date is not None:
            start = datetime.combine(on_date, time.min, tzinfo=timezone.utc)
            end = datetime.combine(on_date, time.max, tzinfo=timezone.utc)
            stmt = stmt.where(Order.created_at >= start, Order.created_at <= end)
        stmt = stmt.order_by(Order.created_at.desc(), Order.id.desc()).limit(limit)
        return list(self.db.scalars(stmt).unique().all())

    def list_kitchen_orders(self) -> list[Order]:
        kitchen_statuses = [
            OrderStatus.ACCEPTED.value,
            OrderStatus.PREPARING.value,
            OrderStatus.READY.value,
        ]
        stmt = (
            self._base_query()
            .where(Order.status.in_(kitchen_statuses))
            .order_by(Order.accepted_at.asc(), Order.created_at.asc())
        )
        return list(self.db.scalars(stmt).unique().all())

    def next_order_number(self) -> str:
        max_id = self.db.scalar(select(func.max(Order.id))) or 0
        today = datetime.now(timezone.utc).strftime("%y%m%d")
        return f"ORD-{today}-{max_id + 1:04d}"

    def add_and_commit(self, order: Order) -> Order:
        self.db.add(order)
        self.db.commit()
        return self.get_by_id(order.id)

    def commit_and_reload(self, order_id: int) -> Order:
        self.db.commit()
        return self.get_by_id(order_id)

    def get_popular_items(self, limit: int = 6) -> list[dict]:
        excluded = [OrderStatus.REJECTED.value, OrderStatus.CANCELLED.value]
        rows = self.db.execute(
            select(
                OrderItem.item_name,
                func.sum(OrderItem.quantity).label("qty_sold"),
                func.sum(OrderItem.total_price).label("revenue"),
            )
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.status.not_in(excluded))
            .group_by(OrderItem.item_name)
            .order_by(func.sum(OrderItem.quantity).desc())
            .limit(limit)
        ).all()
        return [
            {"item_name": r[0], "quantity_sold": int(r[1] or 0), "revenue": float(r[2] or 0)}
            for r in rows
        ]
