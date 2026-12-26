from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from app.models.order import ALLOWED_TRANSITIONS, Order, OrderItem, OrderStatus, OrderStatusHistory
from app.models.user import User
from app.repositories.menu_repository import MenuRepository
from app.repositories.order_repository import OrderRepository
from app.repositories.table_repository import TableRepository
from app.schemas.order import OrderCreate
from app.services import notification_service


def _money(value: Decimal | float) -> Decimal:
    return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class OrderService:
    def __init__(self, db: Session):
        self.db = db
        self.order_repo = OrderRepository(db)
        self.menu_repo = MenuRepository(db)
        self.table_repo = TableRepository(db)

    def _calculate_customization_delta(self, menu_item, customization: Optional[dict]) -> Decimal:
        if not customization or not menu_item.customization_options:
            return Decimal("0.00")
        extra = Decimal("0.00")
        for group in menu_item.customization_options:
            group_name = group.get("name")
            selected = customization.get(group_name)
            if not selected:
                continue
            selected_list = selected if isinstance(selected, list) else [selected]
            for choice in group.get("choices", []):
                if choice.get("label") in selected_list:
                    extra += _money(choice.get("price_delta", 0))
        return extra

    def create_order(self, data: OrderCreate) -> Order:
        # Prevent duplicate submission via client_request_id
        if data.client_request_id:
            existing = self.order_repo.get_by_client_request_id(data.client_request_id)
            if existing:
                return existing

        table = self.table_repo.get_by_qr(data.qr_identifier)
        if not table:
            raise NotFoundError("Invalid QR code. This table could not be found.")
        if not table.is_active:
            raise BadRequestError(f"{table.table_number} is currently inactive. Please contact staff.")
        if table.activation_status != "APPROVED":
            raise BadRequestError(
                f"{table.table_number} is waiting for staff activation before orders can be placed."
            )

        if not data.items:
            raise BadRequestError("Your cart is empty. Add at least one item to place an order.")

        subtotal = Decimal("0.00")
        order_items: list[OrderItem] = []

        for req_item in data.items:
            if req_item.quantity <= 0:
                raise BadRequestError("Item quantity must be at least 1.")
            menu_item = self.menu_repo.get_item(req_item.menu_item_id)
            if not menu_item:
                raise NotFoundError(f"Menu item #{req_item.menu_item_id} does not exist.")
            if not menu_item.is_available:
                raise BadRequestError(f"'{menu_item.name}' is currently unavailable. Please remove it from your cart.")

            extra = self._calculate_customization_delta(menu_item, req_item.customization)
            unit_price = _money(menu_item.price) + extra
            line_total = _money(unit_price * req_item.quantity)
            subtotal += line_total

            order_items.append(
                OrderItem(
                    menu_item_id=menu_item.id,
                    item_name=menu_item.name,
                    unit_price=unit_price,
                    quantity=req_item.quantity,
                    total_price=line_total,
                    customization=req_item.customization,
                    special_instructions=req_item.special_instructions,
                )
            )

        tax_rate = Decimal(str(settings.DEFAULT_TAX_RATE))
        tax_amount = _money(subtotal * tax_rate)
        total_amount = _money(subtotal + tax_amount)

        order = Order(
            order_number=self.order_repo.next_order_number(),
            table_id=table.id,
            client_request_id=data.client_request_id,
            status=OrderStatus.PLACED.value,
            subtotal=subtotal,
            tax_amount=tax_amount,
            total_amount=total_amount,
            special_instructions=data.special_instructions,
            items=order_items,
            history=[
                OrderStatusHistory(
                    previous_status=None,
                    new_status=OrderStatus.PLACED.value,
                    changed_by=None,
                    remarks="Order placed by customer via QR menu.",
                )
            ],
        )
        created = self.order_repo.add_and_commit(order)
        notification_service.notify_order_placed(created)
        return created

    def get_customer_order(self, order_id: int, qr_identifier: str) -> Order:
        order = self.order_repo.get_by_id(order_id)
        if not order:
            raise NotFoundError("Order not found.")
        if not order.table or order.table.qr_code_identifier != qr_identifier.strip():
            raise ForbiddenError("You are not authorized to view another table's order.")
        return order

    def cancel_customer_order(self, order_id: int, qr_identifier: str) -> Order:
        order = self.get_customer_order(order_id, qr_identifier)
        if order.status not in {OrderStatus.PLACED.value, OrderStatus.ACCEPTED.value}:
            raise ConflictError("Orders can only be cancelled before the kitchen starts preparing them.")
        previous = order.status
        order.status = OrderStatus.CANCELLED.value
        order.history.append(OrderStatusHistory(
            previous_status=previous,
            new_status=OrderStatus.CANCELLED.value,
            changed_by=None,
            remarks="Cancelled by customer.",
        ))
        updated = self.order_repo.commit_and_reload(order.id)
        notification_service.notify_order_updated(updated, "order.cancelled")
        return updated

    def request_bill(self, order_id: int, qr_identifier: str) -> Order:
        order = self.get_customer_order(order_id, qr_identifier)
        if order.status in {OrderStatus.REJECTED.value, OrderStatus.CANCELLED.value}:
            raise BadRequestError("Cannot request a bill for a rejected or cancelled order.")
        if order.status != OrderStatus.SERVED.value and order.status != OrderStatus.COMPLETED.value:
            raise BadRequestError(
                "Bill can be requested once your order has been served. Current status: " + order.status
            )
        if order.bill_requested:
            return order
        order.bill_requested = True
        order.bill_requested_at = datetime.now(timezone.utc)
        order.history.append(
            OrderStatusHistory(
                previous_status=order.status,
                new_status=order.status,
                changed_by=None,
                remarks="Customer requested the bill.",
            )
        )
        updated = self.order_repo.commit_and_reload(order.id)
        notification_service.notify_bill_requested(updated)
        return updated

    def transition(
        self,
        order_id: int,
        target_status: OrderStatus,
        actor: User,
        remarks: Optional[str] = None,
        rejection_reason: Optional[str] = None,
    ) -> Order:
        order = self.order_repo.get_by_id(order_id)
        if not order:
            raise NotFoundError("Order not found.")

        current = order.status
        allowed = ALLOWED_TRANSITIONS.get(current, set())
        if target_status.value not in allowed:
            raise ConflictError(
                f"Invalid order transition: cannot move {order.order_number} from {current} to {target_status.value}."
            )

        now = datetime.now(timezone.utc)
        order.status = target_status.value
        if target_status == OrderStatus.ACCEPTED:
            order.accepted_at = now
        elif target_status == OrderStatus.PREPARING:
            order.preparing_at = now
        elif target_status == OrderStatus.READY:
            order.ready_at = now
        elif target_status == OrderStatus.SERVED:
            order.served_at = now
        elif target_status == OrderStatus.COMPLETED:
            order.completed_at = now
        elif target_status == OrderStatus.REJECTED:
            order.rejection_reason = rejection_reason or remarks or "Rejected by staff."

        order.history.append(
            OrderStatusHistory(
                previous_status=current,
                new_status=target_status.value,
                changed_by=actor.id,
                remarks=remarks or rejection_reason or f"Status updated to {target_status.value}.",
            )
        )

        updated = self.order_repo.commit_and_reload(order.id)
        event_name = f"order.{target_status.value.lower()}"
        notification_service.notify_order_updated(updated, event_name)
        return updated
