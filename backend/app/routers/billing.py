from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.session import get_db
from app.models.user import User, UserRole
from app.repositories.billing_repository import BillingRepository
from app.schemas.billing import BillGenerateRequest, BillResponse, PaymentUpdateRequest
from app.services.billing_service import BillingService
from app.services.serializers import serialize_bill

router = APIRouter(prefix="/api/billing", tags=["Billing"])

billing_guard = require_roles(UserRole.STAFF.value, UserRole.ADMIN.value)


@router.get("/bills", response_model=list[BillResponse])
def list_bills(
    payment_status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _user: User = Depends(billing_guard),
):
    bills = BillingRepository(db).list_all(payment_status=payment_status)
    return [serialize_bill(b) for b in bills]


@router.post("/orders/{order_id}/generate", response_model=BillResponse, status_code=status.HTTP_201_CREATED)
def generate_bill(
    order_id: int,
    payload: BillGenerateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(billing_guard),
):
    bill = BillingService(db).generate_bill(order_id, payload, actor=user)
    return serialize_bill(bill)


@router.get("/orders/{order_id}", response_model=BillResponse)
def get_bill_by_order(
    order_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(billing_guard),
):
    bill = BillingService(db).get_bill_by_order(order_id)
    return serialize_bill(bill)


@router.patch("/{bill_id}/payment", response_model=BillResponse)
def record_payment(
    bill_id: int,
    payload: PaymentUpdateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(billing_guard),
):
    bill = BillingService(db).mark_paid(bill_id, payload.payment_method, actor=user)
    return serialize_bill(bill)
