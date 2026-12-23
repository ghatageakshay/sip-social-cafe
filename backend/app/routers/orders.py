from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.core.security import require_roles
from app.db.session import get_db
from app.models.user import User, UserRole
from app.repositories.order_repository import OrderRepository
from app.schemas.order import OrderResponse
from app.services.serializers import serialize_order

router = APIRouter(prefix="/api/orders", tags=["Orders"])


@router.get("/{order_id}", response_model=OrderResponse)
def get_order_by_id(
    order_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(
        require_roles(UserRole.ADMIN.value, UserRole.STAFF.value, UserRole.KITCHEN.value)
    ),
):
    order = OrderRepository(db).get_by_id(order_id)
    if not order:
        raise NotFoundError("Order not found.")
    return serialize_order(order)
