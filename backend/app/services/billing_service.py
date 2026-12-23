from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.models.billing import Bill, PaymentMethod, PaymentStatus
from app.models.order import OrderStatus, OrderStatusHistory
from app.models.user import User
from app.repositories.billing_repository import BillingRepository
from app.repositories.order_repository import OrderRepository
from app.schemas.billing import BillGenerateRequest
from app.services import notification_service


def _money(value: Decimal | float) -> Decimal:
    return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class BillingService:
    def __init__(self, db: Session):
        self.db = db
        self.billing_repo = BillingRepository(db)
        self.order_repo = OrderRepository(db)

    def generate_bill(self, order_id: int, data: BillGenerateRequest, actor: User) -> Bill:
        order = self.order_repo.get_by_id(order_id)
        if not order:
            raise NotFoundError("Order not found.")
        if order.status in {OrderStatus.REJECTED.value, OrderStatus.CANCELLED.value}:
            raise BadRequestError("Cannot generate a bill for a rejected or cancelled order.")
        if order.status not in {OrderStatus.SERVED.value, OrderStatus.COMPLETED.value}:
            raise BadRequestError(
                f"Order must be SERVED before generating the bill (current status: {order.status})."
            )

        existing = self.billing_repo.get_by_order_id(order_id)
        if existing:
            raise ConflictError(f"Bill {existing.bill_number} has already been generated for this order.")

        subtotal = _money(order.subtotal)
        tax_rate = Decimal(str(data.tax_rate if data.tax_rate is not None else settings.DEFAULT_TAX_RATE))
        discount = _money(data.discount_amount)
        if discount > subtotal:
            raise BadRequestError("Discount cannot exceed order subtotal.")

        taxable = subtotal - discount
        tax_amount = _money(taxable * tax_rate)
        total_amount = _money(taxable + tax_amount)

        bill = Bill(
            bill_number=self.billing_repo.next_bill_number(),
            order_id=order.id,
            subtotal=subtotal,
            tax_amount=tax_amount,
            discount_amount=discount,
            total_amount=total_amount,
            payment_status=PaymentStatus.UNPAID.value,
        )
        created = self.billing_repo.create(bill)
        notification_service.notify_bill_updated(created, "bill.generated")
        return created

    def get_bill_by_order(self, order_id: int) -> Bill:
        bill = self.billing_repo.get_by_order_id(order_id)
        if not bill:
            raise NotFoundError("Bill has not been generated for this order yet.")
        return bill

    def mark_paid(self, bill_id: int, payment_method: PaymentMethod, actor: User) -> Bill:
        bill = self.billing_repo.get_by_id(bill_id)
        if not bill:
            raise NotFoundError("Bill not found.")
        if bill.payment_status == PaymentStatus.PAID.value:
            raise ConflictError(f"Bill {bill.bill_number} is already marked as PAID.")

        now = datetime.now(timezone.utc)
        bill.payment_status = PaymentStatus.PAID.value
        bill.payment_method = payment_method.value
        bill.paid_at = now

        order = bill.order
        if order and order.status == OrderStatus.SERVED.value:
            prev = order.status
            order.status = OrderStatus.COMPLETED.value
            order.completed_at = now
            order.history.append(
                OrderStatusHistory(
                    previous_status=prev,
                    new_status=OrderStatus.COMPLETED.value,
                    changed_by=actor.id,
                    remarks=f"Payment received via {payment_method.value}. Order completed.",
                )
            )

        updated = self.billing_repo.commit_and_reload(bill.id)
        notification_service.notify_bill_updated(updated, "bill.paid")
        if updated.order:
            notification_service.notify_order_updated(updated.order, "order.completed")
        return updated
