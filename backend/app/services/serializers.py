from app.models.billing import Bill
from app.models.menu import MenuItem
from app.models.order import Order
from app.models.table import CafeTable
from app.schemas.billing import BillResponse
from app.schemas.menu import MenuItemResponse
from app.schemas.order import (
    OrderBillSummary,
    OrderItemResponse,
    OrderResponse,
    OrderStatusHistoryResponse,
)
from app.schemas.table import TableResponse
from app.core.config import settings


# Local replacements for the menu photos supplied by the cafe. Keep these
# overrides in serialization so existing database image URLs cannot mask them.
MENU_IMAGE_OVERRIDES = {
    "vegetable maggi": "/uploads/menu-images/vegetable-maggi.jpg",
    "plain maggi": "/uploads/menu-images/plain-maggi.jpg",
    "peri peri maggi": "/uploads/menu-images/periperi.jpg",
    "alfredo maggi": "/uploads/menu-images/alfredo.jpg",
    "strawberry cream": "/uploads/menu-images/strawberry-cream.jpg",
    "london strawberry chocolate": "/uploads/menu-images/london-strawberry-chocolate.jpg",
    "smoky bbq paneer nachos": "/uploads/menu-images/bbqpanner.webp",
    "classic mexican nachos": "/uploads/menu-images/classic-mexican-nachos.jpg",
    "cheesy makhani nachos": "/uploads/menu-images/makhni.jpg",
    "cheese corn & jalapeno nachos": "/uploads/menu-images/cheese-corn-jalapeno-nachos.jpg",
}


def serialize_menu_item(item: MenuItem) -> MenuItemResponse:
    return MenuItemResponse(
        id=item.id,
        category_id=item.category_id,
        category_name=item.category.name if item.category else None,
        name=item.name,
        description=item.description,
        price=float(item.price),
        image_url=MENU_IMAGE_OVERRIDES.get(item.name.strip().casefold(), item.image_url),
        is_available=item.is_available,
        is_veg=item.is_veg,
        prep_time_minutes=item.prep_time_minutes,
        customization_options=item.customization_options,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def serialize_table(table: CafeTable, active_orders_count: int = 0) -> TableResponse:
    activation_status = getattr(table, "activation_status", None) or "IDLE"
    if not table.is_active:
        current_status = "Inactive"
    elif active_orders_count > 0:
        current_status = "Occupied"
    elif activation_status == "PENDING":
        current_status = "Awaiting Approval"
    elif activation_status == "APPROVED":
        current_status = "Activated"
    else:
        current_status = "Available"

    return TableResponse(
        id=table.id,
        table_number=table.table_number,
        qr_code_identifier=table.qr_code_identifier,
        capacity=table.capacity,
        is_active=table.is_active,
        activation_status=activation_status,
        activation_requested_at=getattr(table, "activation_requested_at", None),
        activated_at=getattr(table, "activated_at", None),
        created_at=table.created_at,
        qr_url=f"{settings.FRONTEND_BASE_URL}/menu/{table.qr_code_identifier}",
        active_orders_count=active_orders_count,
        current_status=current_status,
    )


def serialize_order(order: Order) -> OrderResponse:
    bill_summary = None
    if order.bill:
        bill_summary = OrderBillSummary(
            id=order.bill.id,
            bill_number=order.bill.bill_number,
            subtotal=float(order.bill.subtotal),
            tax_amount=float(order.bill.tax_amount),
            discount_amount=float(order.bill.discount_amount),
            total_amount=float(order.bill.total_amount),
            payment_status=order.bill.payment_status,
            payment_method=order.bill.payment_method,
            generated_at=order.bill.generated_at,
            paid_at=order.bill.paid_at,
        )
    return OrderResponse(
        id=order.id,
        order_number=order.order_number,
        table_id=order.table_id,
        table_number=order.table.table_number if order.table else None,
        qr_identifier=order.table.qr_code_identifier if order.table else None,
        status=order.status,
        subtotal=float(order.subtotal),
        tax_amount=float(order.tax_amount),
        total_amount=float(order.total_amount),
        special_instructions=order.special_instructions,
        rejection_reason=order.rejection_reason,
        bill_requested=order.bill_requested,
        bill_requested_at=order.bill_requested_at,
        accepted_at=order.accepted_at,
        preparing_at=order.preparing_at,
        ready_at=order.ready_at,
        served_at=order.served_at,
        completed_at=order.completed_at,
        created_at=order.created_at,
        updated_at=order.updated_at,
        items=[
            OrderItemResponse(
                id=i.id,
                menu_item_id=i.menu_item_id,
                item_name=i.item_name,
                unit_price=float(i.unit_price),
                quantity=i.quantity,
                total_price=float(i.total_price),
                customization=i.customization,
                special_instructions=i.special_instructions,
            )
            for i in order.items
        ],
        history=[
            OrderStatusHistoryResponse(
                id=h.id,
                previous_status=h.previous_status,
                new_status=h.new_status,
                changed_by=h.changed_by,
                actor_name=h.actor.full_name if h.actor else "Guest / System",
                changed_at=h.changed_at,
                remarks=h.remarks,
            )
            for h in order.history
        ],
        assigned_staff_id=order.staff_assignment.staff_id if order.staff_assignment else None,
        assigned_staff_name=order.staff_assignment.staff.full_name if order.staff_assignment and order.staff_assignment.staff else None,
        bill=bill_summary,
    )


def serialize_bill(bill: Bill) -> BillResponse:
    order = bill.order
    return BillResponse(
        id=bill.id,
        bill_number=bill.bill_number,
        order_id=bill.order_id,
        order_number=order.order_number if order else None,
        table_number=order.table.table_number if order and order.table else None,
        order_status=order.status if order else None,
        subtotal=float(bill.subtotal),
        tax_amount=float(bill.tax_amount),
        discount_amount=float(bill.discount_amount),
        total_amount=float(bill.total_amount),
        payment_status=bill.payment_status,
        payment_method=bill.payment_method,
        generated_at=bill.generated_at,
        paid_at=bill.paid_at,
        items=[
            OrderItemResponse(
                id=i.id,
                menu_item_id=i.menu_item_id,
                item_name=i.item_name,
                unit_price=float(i.unit_price),
                quantity=i.quantity,
                total_price=float(i.total_price),
                customization=i.customization,
                special_instructions=i.special_instructions,
            )
            for i in (order.items if order else [])
        ],
    )
