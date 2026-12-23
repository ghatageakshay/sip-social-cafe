from typing import Optional

from fastapi import APIRouter, Depends, Header, Query, status
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, NotFoundError
from app.db.session import get_db
from app.repositories.menu_repository import MenuRepository
from app.repositories.order_repository import OrderRepository
from app.repositories.table_repository import TableRepository
from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.order import OrderCreate, OrderResponse
from app.schemas.table import TableResponse
from app.services.order_service import OrderService
from app.services.serializers import serialize_menu_item, serialize_order, serialize_table

router = APIRouter(prefix="/api/customer", tags=["Customer"])


def _resolve_qr(qr_identifier: Optional[str], header_qr: Optional[str]) -> str:
    value = (qr_identifier or header_qr or "").strip()
    if not value:
        raise BadRequestError("Table QR identifier is required to access order details.")
    return value


@router.get("/menu/categories", response_model=list[CategoryResponse])
def get_categories(db: Session = Depends(get_db)):
    repo = MenuRepository(db)
    return [CategoryResponse.model_validate(c) for c in repo.list_categories(active_only=True)]


@router.get("/menu", response_model=list[MenuItemResponse])
def get_menu(
    category_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    include_unavailable: bool = Query(True),
    db: Session = Depends(get_db),
):
    repo = MenuRepository(db)
    items = repo.list_items(
        category_id=category_id,
        available_only=not include_unavailable,
        search=search,
    )
    return [serialize_menu_item(item) for item in items]


@router.get("/tables/{qr_identifier}", response_model=TableResponse)
def get_table_by_qr(qr_identifier: str, db: Session = Depends(get_db)):
    repo = TableRepository(db)
    table = repo.get_by_qr(qr_identifier)
    if not table:
        raise NotFoundError("Invalid QR code. This table could not be found.")
    if not table.is_active:
        raise BadRequestError(f"{table.table_number} is currently unavailable.")
    counts = repo.count_active_orders_by_table()
    return serialize_table(table, counts.get(table.id, 0))


@router.get("/tables/{qr_identifier}/orders", response_model=list[OrderResponse])
def get_table_orders(qr_identifier: str, db: Session = Depends(get_db)):
    table_repo = TableRepository(db)
    table = table_repo.get_by_qr(qr_identifier)
    if not table:
        raise NotFoundError("Invalid QR code. This table could not be found.")
    order_repo = OrderRepository(db)
    orders = order_repo.list_orders(table_id=table.id, limit=25)
    return [serialize_order(o) for o in orders]


@router.post("/orders", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def place_order(payload: OrderCreate, db: Session = Depends(get_db)):
    service = OrderService(db)
    order = service.create_order(payload)
    return serialize_order(order)


@router.get("/orders/{order_id}", response_model=OrderResponse)
def get_order_status(
    order_id: int,
    qr_identifier: Optional[str] = Query(None),
    x_table_qr: Optional[str] = Header(None, alias="X-Table-QR"),
    db: Session = Depends(get_db),
):
    qr = _resolve_qr(qr_identifier, x_table_qr)
    service = OrderService(db)
    order = service.get_customer_order(order_id, qr)
    return serialize_order(order)


@router.post("/orders/{order_id}/request-bill", response_model=OrderResponse)
def request_bill(
    order_id: int,
    qr_identifier: Optional[str] = Query(None),
    x_table_qr: Optional[str] = Header(None, alias="X-Table-QR"),
    db: Session = Depends(get_db),
):
    qr = _resolve_qr(qr_identifier, x_table_qr)
    service = OrderService(db)
    order = service.request_bill(order_id, qr)
    return serialize_order(order)


@router.post("/orders/{order_id}/cancel", response_model=OrderResponse)
def cancel_order(
    order_id: int,
    qr_identifier: Optional[str] = Query(None),
    x_table_qr: Optional[str] = Header(None, alias="X-Table-QR"),
    db: Session = Depends(get_db),
):
    qr = _resolve_qr(qr_identifier, x_table_qr)
    order = OrderService(db).cancel_customer_order(order_id, qr)
    return serialize_order(order)
