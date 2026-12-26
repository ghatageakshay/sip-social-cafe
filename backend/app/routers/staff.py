from typing import Optional
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.core.security import require_roles
from app.db.session import get_db
from app.models.order import Order, OrderStaffAssignment, OrderStatus
from app.models.table import TableActivationStatus
from app.models.user import User, UserRole
from app.repositories.order_repository import OrderRepository
from app.repositories.table_repository import TableRepository
from app.schemas.order import OrderResponse, RejectOrderRequest, StaffAssignmentRequest
from app.schemas.user import UserResponse
from app.schemas.table import TableResponse
from app.services import notification_service
from app.services.order_service import OrderService
from app.services.serializers import serialize_order, serialize_table

router = APIRouter(prefix="/api/staff", tags=["Staff"])

staff_guard = require_roles(UserRole.STAFF.value, UserRole.ADMIN.value)

WORKING_STATUSES = {
    OrderStatus.ACCEPTED.value,
    OrderStatus.PREPARING.value,
    OrderStatus.READY.value,
    OrderStatus.SERVED.value,
}

REMAINING_MINUTES = {
    OrderStatus.PLACED.value: 25,
    OrderStatus.ACCEPTED.value: 20,
    OrderStatus.PREPARING.value: 12,
    OrderStatus.READY.value: 5,
    OrderStatus.SERVED.value: 5,
}


def _staff_availability(db: Session) -> tuple[list[dict], set[int]]:
    staff_members = db.query(User).filter(
        User.role == UserRole.STAFF.value,
        User.is_active.is_(True),
    ).order_by(User.full_name).all()
    assignments = db.query(OrderStaffAssignment).join(Order).all()
    workloads: dict[int, list[Order]] = {member.id: [] for member in staff_members}
    for assignment in assignments:
        if assignment.staff_id in workloads and assignment.order.status not in {
            OrderStatus.COMPLETED.value,
            OrderStatus.REJECTED.value,
            OrderStatus.CANCELLED.value,
        }:
            workloads[assignment.staff_id].append(assignment.order)

    available_ids: set[int] = set()
    now = datetime.now(timezone.utc)
    result = []
    for member in staff_members:
        orders = workloads[member.id]
        working = [order for order in orders if order.status in WORKING_STATUSES]
        queued = [order for order in orders if order.status == OrderStatus.PLACED.value]
        is_available = not working
        if is_available:
            available_ids.add(member.id)
        remaining = sum(REMAINING_MINUTES.get(order.status, 15) for order in working + queued)
        expected = now + timedelta(minutes=remaining) if remaining else now
        result.append({
            "id": member.id,
            "full_name": member.full_name,
            "email": member.email,
            "role": member.role,
            "is_active": member.is_active,
            "created_at": member.created_at,
            "is_available": is_available,
            "active_orders": len(working),
            "queued_orders": len(queued),
            "expected_available_at": expected,
        })
    return result, available_ids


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


@router.get("/assignable-staff", response_model=list[UserResponse])
def list_assignable_staff(db: Session = Depends(get_db), _user: User = Depends(staff_guard)):
    staff, _ = _staff_availability(db)
    return staff


@router.put("/orders/{order_id}/assignment", response_model=OrderResponse)
def assign_order_staff(
    order_id: int,
    payload: StaffAssignmentRequest,
    db: Session = Depends(get_db),
    _user: User = Depends(staff_guard),
):
    order = OrderRepository(db).get_by_id(order_id)
    if not order:
        raise NotFoundError("Order not found.")
    assignment = db.query(OrderStaffAssignment).filter(OrderStaffAssignment.order_id == order_id).first()
    staff_availability, available_ids = _staff_availability(db)
    availability_by_id = {member["id"]: member for member in staff_availability}

    if payload.auto_assign:
        if not availability_by_id:
            raise NotFoundError("No active floor staff members available.")
        if available_ids:
            chosen_id = min(available_ids)
        else:
            chosen_id = min(
                availability_by_id,
                key=lambda staff_id: (
                    availability_by_id[staff_id]["expected_available_at"],
                    availability_by_id[staff_id]["full_name"],
                ),
            )
        payload.staff_id = chosen_id

    if payload.staff_id is None:
        if assignment:
            db.delete(assignment)
    else:
        staff_user = db.query(User).filter(
            User.id == payload.staff_id,
            User.role == UserRole.STAFF.value,
            User.is_active.is_(True),
        ).first()
        if not staff_user:
            raise NotFoundError("Active floor staff member not found.")
        staff_state = availability_by_id.get(staff_user.id)
        if staff_state and not staff_state["is_available"] and available_ids:
            raise ConflictError(
                "This staff member is currently assigned to a working order. Choose an available staff member."
            )
        if assignment:
            assignment.staff_id = staff_user.id
        else:
            db.add(OrderStaffAssignment(order_id=order_id, staff_id=staff_user.id))
    db.commit()
    return serialize_order(OrderRepository(db).get_by_id(order_id))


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
    reason = payload.reason.strip()
    if len(reason) < 2:
        raise BadRequestError("Please enter a rejection reason of at least 2 characters.")
    order = OrderService(db).transition(
        order_id,
        OrderStatus.REJECTED,
        actor=user,
        rejection_reason=reason,
        remarks=f"Rejected by {user.full_name}: {reason}",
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


def _set_table_activation(
    db: Session,
    table_id: int,
    status_value: TableActivationStatus,
    event: str,
) -> TableResponse:
    repo = TableRepository(db)
    table = repo.get_by_id(table_id)
    if not table:
        raise NotFoundError("Table not found.")
    if not table.is_active and status_value == TableActivationStatus.APPROVED:
        raise BadRequestError(f"{table.table_number} is inactive and cannot be approved.")
    table.activation_status = status_value.value
    if status_value == TableActivationStatus.APPROVED:
        table.activated_at = datetime.now(timezone.utc)
    elif status_value == TableActivationStatus.IDLE:
        table.activation_requested_at = None
        table.activated_at = None
    else:
        table.activated_at = None
    table = repo.update(table)
    active_count = repo.count_active_orders_by_table().get(table.id, 0)
    notification_service.notify_table_updated(table, event, active_count)
    return serialize_table(table, active_count)


@router.patch("/tables/{table_id}/approve", response_model=TableResponse)
def approve_table(
    table_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(staff_guard),
):
    return _set_table_activation(db, table_id, TableActivationStatus.APPROVED, "table.approved")


@router.patch("/tables/{table_id}/decline", response_model=TableResponse)
def decline_table(
    table_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(staff_guard),
):
    return _set_table_activation(db, table_id, TableActivationStatus.DECLINED, "table.declined")


@router.patch("/tables/{table_id}/reset", response_model=TableResponse)
def reset_table(
    table_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(staff_guard),
):
    return _set_table_activation(db, table_id, TableActivationStatus.IDLE, "table.reset")
