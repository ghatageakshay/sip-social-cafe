from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.session import get_db
from app.models.order import OrderStatus
from app.models.user import User, UserRole
from app.repositories.order_repository import OrderRepository
from app.schemas.order import OrderResponse
from app.services.order_service import OrderService
from app.services.serializers import serialize_order

router = APIRouter(prefix="/api/kitchen", tags=["Kitchen"])

kitchen_guard = require_roles(UserRole.KITCHEN.value, UserRole.ADMIN.value)


@router.get("/orders", response_model=list[OrderResponse])
def list_kitchen_orders(
    db: Session = Depends(get_db),
    _user: User = Depends(kitchen_guard),
):
    orders = OrderRepository(db).list_kitchen_orders()
    return [serialize_order(o) for o in orders]


@router.patch("/orders/{order_id}/start", response_model=OrderResponse)
def start_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(kitchen_guard),
):
    order = OrderService(db).transition(
        order_id,
        OrderStatus.PREPARING,
        actor=user,
        remarks=f"Kitchen preparation started by {user.full_name}.",
    )
    return serialize_order(order)


@router.patch("/orders/{order_id}/ready", response_model=OrderResponse)
def mark_ready(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(kitchen_guard),
):
    order = OrderService(db).transition(
        order_id,
        OrderStatus.READY,
        actor=user,
        remarks=f"Order marked ready by {user.full_name}.",
    )
    return serialize_order(order)
