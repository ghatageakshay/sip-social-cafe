from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.core.security import require_roles
from app.db.session import get_db
from app.models.order import OrderStatus
from app.models.user import User, UserRole
from app.repositories.order_repository import OrderRepository
from app.repositories.table_repository import TableRepository
from app.schemas.order import OrderResponse, RejectOrderRequest
from app.schemas.table import TableResponse
from app.services.order_service import OrderService
from app.services.serializers import serialize_order, serialize_table

router = APIRouter(prefix="/api/staff", tags=["Staff"])

staff_guard = require_roles(UserRole.STAFF.value, UserRole.ADMIN.value)


@router.get("/orders", response_model=list[OrderResponse])
def list_staff_orders(
    status: Optional[str] = Query(None),
    bill_requested: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
    _user: User = Depends(staff_guard),
):
    statuses = [s.strip().upper() for s in status.split(",") if s.strip()] if status else None
    orders = OrderRepository(db).list_orders(statuses=statuses)
    if bill_requested is not None:
        orders = [o for o in orders if o.bill_requested == bill_requested]
    return [serialize_order(o) for o in orders]


@router.get("/orders/{order_id}", response_model=OrderResponse)
def get_staff_order(
    order_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(staff_guard),
):
    order = OrderRepository(db).get_by_id(order_id)
    if not order:
        raise NotFoundError("Order not found.")
    return serialize_order(order)


@router.patch("/orders/{order_id}/accept", response_model=OrderResponse)
def accept_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(staff_guard),
):
    order = OrderService(db).transition(
        order_id,
        OrderStatus.ACCEPTED,
        actor=user,
        remarks=f"Accepted by {user.full_name} and sent to kitchen.",
    )
    return serialize_order(order)


@router.patch("/orders/{order_id}/reject", response_model=OrderResponse)
def reject_order(
    order_id: int,
    payload: RejectOrderRequest,
    db: Session = Depends(get_db),
    user: User = Depends(staff_guard),
):
    order = OrderService(db).transition(
        order_id,
        OrderStatus.REJECTED,
        actor=user,
        rejection_reason=payload.reason.strip(),
        remarks=f"Rejected by {user.full_name}: {payload.reason.strip()}",
    )
    return serialize_order(order)


@router.patch("/orders/{order_id}/serve", response_model=OrderResponse)
def serve_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(staff_guard),
):
    order = OrderService(db).transition(
        order_id,
        OrderStatus.SERVED,
        actor=user,
        remarks=f"Served to table by {user.full_name}.",
    )
    return serialize_order(order)


@router.get("/tables", response_model=list[TableResponse])
def list_staff_tables(
    db: Session = Depends(get_db),
    _user: User = Depends(staff_guard),
):
    repo = TableRepository(db)
    tables = repo.list_all()
    counts = repo.count_active_orders_by_table()
    return [serialize_table(t, counts.get(t.id, 0)) for t in tables]
