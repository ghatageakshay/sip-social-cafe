from typing import Any

from app.models.order import Order
from app.models.table import CafeTable
from app.services.serializers import serialize_bill, serialize_order, serialize_table
from app.websocket.manager import manager


def _order_payload(order: Order) -> dict[str, Any]:
    return serialize_order(order).model_dump(mode="json")


def notify_order_placed(order: Order) -> None:
    payload = _order_payload(order)
    manager.schedule(manager.broadcast_staff("order.placed", payload))
    if order.table:
        manager.schedule(
            manager.broadcast_table(order.table.qr_code_identifier, "order.updated", payload)
        )


def notify_order_updated(order: Order, event: str) -> None:
    payload = _order_payload(order)
    manager.schedule(manager.broadcast_staff(event, payload))
    manager.schedule(manager.broadcast_kitchen(event, payload))
    if order.table:
        manager.schedule(
            manager.broadcast_table(order.table.qr_code_identifier, "order.updated", payload)
        )


def notify_bill_requested(order: Order) -> None:
    payload = _order_payload(order)
    manager.schedule(manager.broadcast_staff("bill.requested", payload))
    if order.table:
        manager.schedule(
            manager.broadcast_table(order.table.qr_code_identifier, "order.updated", payload)
        )


def notify_bill_updated(bill, event: str) -> None:
    payload = serialize_bill(bill).model_dump(mode="json")
    manager.schedule(manager.broadcast_staff(event, payload))
    if bill.order and bill.order.table:
        manager.schedule(
            manager.broadcast_table(bill.order.table.qr_code_identifier, event, payload)
        )


def notify_table_updated(table: CafeTable, event: str, active_orders_count: int = 0) -> None:
    payload = serialize_table(table, active_orders_count).model_dump(mode="json")
    manager.schedule(manager.broadcast_staff(event, payload))
    manager.schedule(manager.broadcast_table(table.qr_code_identifier, event, payload))
