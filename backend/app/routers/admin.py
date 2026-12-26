import secrets
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.core.security import hash_password, require_roles
from app.db.session import get_db
from app.models.billing import Bill, PaymentStatus
from app.models.category import Category
from app.models.menu import MenuItem
from app.models.order import Order, OrderItem, OrderStatus
from app.models.settings import CafeSettings
from app.models.table import CafeTable
from app.models.user import User, UserRole
from app.repositories.billing_repository import BillingRepository
from app.repositories.menu_repository import MenuRepository
from app.repositories.order_repository import OrderRepository
from app.repositories.table_repository import TableRepository
from app.repositories.user_repository import UserRepository
from app.schemas.billing import BillResponse
from app.schemas.menu import CategoryCreate, CategoryResponse, MenuItemCreate, MenuItemResponse, MenuItemUpdate
from app.schemas.order import OrderResponse
from app.schemas.settings import BillSettingsResponse, BillSettingsUpdate
from app.schemas.table import QRGenerateResponse, TableCreate, TableResponse, TableUpdate
from app.schemas.user import UserCreate, UserResponse, UserUpdate
from app.services.qr_service import generate_qr_base64
from app.services.serializers import serialize_bill, serialize_menu_item, serialize_order, serialize_table

router = APIRouter(prefix="/api/admin", tags=["Admin"])

admin_guard = require_roles(UserRole.ADMIN.value)


@router.get("/dashboard")
def get_dashboard(
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    order_repo = OrderRepository(db)
    billing_repo = BillingRepository(db)

    total_orders = db.scalar(select(func.count(Order.id))) or 0
    active_orders = (
        db.scalar(
            select(func.count(Order.id)).where(
                Order.status.in_(
                    [
                        OrderStatus.PLACED.value,
                        OrderStatus.ACCEPTED.value,
                        OrderStatus.PREPARING.value,
                        OrderStatus.READY.value,
                        OrderStatus.SERVED.value,
                    ]
                )
            )
        )
        or 0
    )
    completed_orders = (
        db.scalar(select(func.count(Order.id)).where(Order.status == OrderStatus.COMPLETED.value))
        or 0
    )
    pending_bills = (
        db.scalar(
            select(func.count(Bill.id)).where(Bill.payment_status == PaymentStatus.UNPAID.value)
        )
        or 0
    )
    bill_requests = (
        db.scalar(
            select(func.count(Order.id)).where(
                Order.bill_requested.is_(True), Order.status == OrderStatus.SERVED.value
            )
        )
        or 0
    )
    total_revenue = billing_repo.total_paid_revenue()
    total_tables = db.scalar(select(func.count(CafeTable.id))) or 0
    active_menu_items = (
        db.scalar(select(func.count(MenuItem.id)).where(MenuItem.is_available.is_(True))) or 0
    )
    total_staff = (
        db.scalar(select(func.count(User.id)).where(User.is_active.is_(True))) or 0
    )

    status_rows = db.execute(select(Order.status, func.count(Order.id)).group_by(Order.status)).all()
    status_breakdown = {row[0]: int(row[1]) for row in status_rows}

    return {
        "total_orders": int(total_orders),
        "active_orders": int(active_orders),
        "completed_orders": int(completed_orders),
        "pending_bills": int(pending_bills),
        "open_bill_requests": int(bill_requests),
        "total_revenue": total_revenue,
        "total_tables": int(total_tables),
        "active_menu_items": int(active_menu_items),
        "active_staff": int(total_staff),
        "popular_items": order_repo.get_popular_items(limit=6),
        "status_breakdown": status_breakdown,
    }


@router.get("/analytics")
def get_sales_analytics(
    days: int = Query(30, ge=7, le=90),
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    end_day = date.today()
    start_day = end_day - timedelta(days=days - 1)
    start_at = datetime.combine(start_day, time.min, tzinfo=timezone.utc)
    end_at = datetime.combine(end_day + timedelta(days=1), time.min, tzinfo=timezone.utc)
    paid_bills = db.scalars(select(Bill).where(
        Bill.payment_status == PaymentStatus.PAID.value,
        Bill.paid_at >= start_at,
        Bill.paid_at < end_at,
    )).all()
    unpaid_bills = db.scalars(select(Bill).where(
        Bill.payment_status == PaymentStatus.UNPAID.value,
        Bill.generated_at >= start_at,
        Bill.generated_at < end_at,
    )).all()
    orders = db.scalars(select(Order).where(
        Order.created_at >= start_at,
        Order.created_at < end_at,
    )).all()
    daily = {}
    for offset in range(days):
        day = start_day + timedelta(days=offset)
        daily[day.isoformat()] = {"date": day.isoformat(), "sales": 0.0, "orders": 0, "bills": 0}

    method_totals: dict[str, dict] = {}
    total_tax = 0.0
    total_discount = 0.0
    for bill in paid_bills:
        paid_at = bill.paid_at
        if paid_at.tzinfo is None:
            paid_at = paid_at.replace(tzinfo=timezone.utc)
        day = paid_at.astimezone(timezone.utc).date().isoformat()
        amount = float(bill.total_amount)
        total_tax += float(bill.tax_amount or 0)
        total_discount += float(bill.discount_amount or 0)
        if day in daily:
            daily[day]["sales"] += amount
            daily[day]["bills"] += 1
        method = (bill.payment_method or "OTHER").upper()
        bucket = method_totals.setdefault(method, {"method": method, "count": 0, "amount": 0.0})
        bucket["count"] += 1
        bucket["amount"] += amount

    for order in orders:
        created_at = order.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        day = created_at.astimezone(timezone.utc).date().isoformat()
        if day in daily and order.status not in {OrderStatus.CANCELLED.value, OrderStatus.REJECTED.value}:
            daily[day]["orders"] += 1

    item_rows = db.execute(
        select(
            OrderItem.item_name,
            func.sum(OrderItem.quantity).label("quantity"),
            func.sum(OrderItem.total_price).label("revenue"),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.created_at >= start_at, Order.created_at < end_at,
               Order.status.notin_([OrderStatus.CANCELLED.value, OrderStatus.REJECTED.value]))
        .group_by(OrderItem.item_name)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(6)
    ).all()

    category_rows = db.execute(
        select(
            func.coalesce(Category.name, "Uncategorized").label("category_name"),
            func.sum(OrderItem.quantity).label("quantity"),
            func.sum(OrderItem.total_price).label("revenue"),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .outerjoin(MenuItem, MenuItem.id == OrderItem.menu_item_id)
        .outerjoin(Category, Category.id == MenuItem.category_id)
        .where(
            Order.created_at >= start_at,
            Order.created_at < end_at,
            Order.status.notin_([OrderStatus.CANCELLED.value, OrderStatus.REJECTED.value]),
        )
        .group_by(func.coalesce(Category.name, "Uncategorized"))
        .order_by(func.sum(OrderItem.total_price).desc())
    ).all()

    today_key = end_day.isoformat()
    today_entry = daily.get(today_key, {"sales": 0.0, "bills": 0, "orders": 0})
    payments_by_method = sorted(
        [
            {"method": row["method"], "count": row["count"], "amount": round(row["amount"], 2)}
            for row in method_totals.values()
        ],
        key=lambda r: r["amount"],
        reverse=True,
    )

    return {
        "days": days,
        "total_sales": round(sum(day["sales"] for day in daily.values()), 2),
        "paid_bills": len(paid_bills),
        "unpaid_bills": len(unpaid_bills),
        "unpaid_amount": round(sum(float(b.total_amount) for b in unpaid_bills), 2),
        "total_tax": round(total_tax, 2),
        "total_discount": round(total_discount, 2),
        "today_sales": round(today_entry["sales"], 2),
        "today_paid_bills": today_entry["bills"],
        "orders": sum(day["orders"] for day in daily.values()),
        "daily": [
            {
                "date": d["date"],
                "sales": round(d["sales"], 2),
                "orders": d["orders"],
                "bills": d["bills"],
            }
            for d in daily.values()
        ],
        "top_items": [
            {
                "name": row.item_name,
                "quantity": int(row.quantity),
                "revenue": round(float(row.revenue or 0), 2),
            }
            for row in item_rows
        ],
        "sales_by_category": [
            {
                "category": row.category_name,
                "quantity": int(row.quantity),
                "revenue": round(float(row.revenue or 0), 2),
            }
            for row in category_rows
        ],
        "payments_by_method": payments_by_method,
    }


@router.get("/bill-settings", response_model=BillSettingsResponse)
def get_bill_settings(
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    row = db.query(CafeSettings).first()
    return BillSettingsResponse.model_validate(row) if row else BillSettingsResponse()


@router.put("/bill-settings", response_model=BillSettingsResponse)
def update_bill_settings(
    payload: BillSettingsUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    row = db.query(CafeSettings).first()
    if not row:
        row = CafeSettings()
        db.add(row)
    row.cafe_name = payload.cafe_name.strip()
    row.receipt_title = payload.receipt_title.strip()
    row.gstin = payload.gstin.strip() if payload.gstin else None
    row.tax_label = payload.tax_label.strip()
    row.footer_line_1 = payload.footer_line_1.strip()
    row.footer_line_2 = payload.footer_line_2.strip() if payload.footer_line_2 else None
    row.show_bill_number = payload.show_bill_number
    row.show_gstin = payload.show_gstin
    row.show_payment_method = payload.show_payment_method
    db.commit()
    db.refresh(row)
    return BillSettingsResponse.model_validate(row)


# ---------- Categories & Menu ----------

@router.get("/categories", response_model=list[CategoryResponse])
def admin_list_categories(
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    return [CategoryResponse.model_validate(c) for c in MenuRepository(db).list_categories(active_only=False)]


@router.post("/categories", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def admin_create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    repo = MenuRepository(db)
    if repo.get_category_by_name(payload.name):
        raise ConflictError("A category with this name already exists.")
    cat = Category(name=payload.name.strip(), description=payload.description.strip(), sort_order=payload.sort_order)
    return CategoryResponse.model_validate(repo.create_category(cat))


@router.get("/menu", response_model=list[MenuItemResponse])
def admin_list_menu(
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    return [serialize_menu_item(i) for i in MenuRepository(db).list_items()]


@router.post("/menu", response_model=MenuItemResponse, status_code=status.HTTP_201_CREATED)
def admin_create_menu_item(
    payload: MenuItemCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    repo = MenuRepository(db)
    if not repo.get_category(payload.category_id):
        raise NotFoundError("Selected category does not exist.")
    item = MenuItem(
        category_id=payload.category_id,
        name=payload.name.strip(),
        description=payload.description.strip(),
        price=Decimal(str(payload.price)),
        image_url=payload.image_url,
        is_available=payload.is_available,
        is_veg=payload.is_veg,
        prep_time_minutes=payload.prep_time_minutes,
        customization_options=payload.customization_options,
    )
    return serialize_menu_item(repo.create_item(item))


@router.put("/menu/{item_id}", response_model=MenuItemResponse)
def admin_update_menu_item(
    item_id: int,
    payload: MenuItemUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    repo = MenuRepository(db)
    item = repo.get_item(item_id)
    if not item:
        raise NotFoundError("Menu item not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "category_id" in updates and not repo.get_category(updates["category_id"]):
        raise NotFoundError("Selected category does not exist.")
    if "price" in updates and updates["price"] is not None:
        updates["price"] = Decimal(str(updates["price"]))
    for key, value in updates.items():
        setattr(item, key, value)
    return serialize_menu_item(repo.update_item(item))


@router.delete("/menu/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_menu_item(
    item_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    repo = MenuRepository(db)
    item = repo.get_item(item_id)
    if not item:
        raise NotFoundError("Menu item not found.")
    repo.delete_item(item)


@router.post("/menu/upload-image")
async def admin_upload_menu_image(
    file: UploadFile = File(...),
    _admin: User = Depends(admin_guard),
):
    allowed = {".jpg", ".jpeg", ".png", ".webp"}
    ext = Path(file.filename or "").suffix.lower()
    if ext not in allowed:
        raise BadRequestError("Unsupported image format. Please upload JPG, PNG, or WEBP.")
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise BadRequestError("Image must be smaller than 5 MB.")
    filename = f"menu-{secrets.token_hex(8)}{ext}"
    dest = settings.RUNTIME_UPLOAD_DIR / filename
    dest.write_bytes(content)
    return {"image_url": f"/uploads/runtime/{filename}", "storage": "local"}


# ---------- Tables & QR ----------

@router.get("/tables", response_model=list[TableResponse])
def admin_list_tables(
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    repo = TableRepository(db)
    counts = repo.count_active_orders_by_table()
    return [serialize_table(t, counts.get(t.id, 0)) for t in repo.list_all()]


@router.post("/tables", response_model=TableResponse, status_code=status.HTTP_201_CREATED)
def admin_create_table(
    payload: TableCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    repo = TableRepository(db)
    if repo.get_by_number(payload.table_number):
        raise ConflictError(f"Table '{payload.table_number}' already exists.")
    qr_id = (payload.qr_code_identifier or f"TBL-{secrets.token_hex(4).upper()}").strip()
    if repo.get_by_qr(qr_id):
        raise ConflictError("QR identifier already in use. Please try again.")
    table = CafeTable(
        table_number=payload.table_number.strip(),
        qr_code_identifier=qr_id,
        capacity=payload.capacity,
        is_active=True,
    )
    return serialize_table(repo.create(table), 0)


@router.put("/tables/{table_id}", response_model=TableResponse)
def admin_update_table(
    table_id: int,
    payload: TableUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    repo = TableRepository(db)
    table = repo.get_by_id(table_id)
    if not table:
        raise NotFoundError("Table not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "table_number" in updates:
        existing = repo.get_by_number(updates["table_number"])
        if existing and existing.id != table.id:
            raise ConflictError(f"Table '{updates['table_number']}' already exists.")
    for key, value in updates.items():
        setattr(table, key, value)
    updated = repo.update(table)
    counts = repo.count_active_orders_by_table()
    return serialize_table(updated, counts.get(updated.id, 0))


@router.post("/tables/{table_id}/generate-qr", response_model=QRGenerateResponse)
def admin_generate_qr(
    table_id: int,
    regenerate: bool = Query(False),
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    repo = TableRepository(db)
    table = repo.get_by_id(table_id)
    if not table:
        raise NotFoundError("Table not found.")
    if regenerate:
        table.qr_code_identifier = f"TBL-{secrets.token_hex(4).upper()}"
        table = repo.update(table)
    url, img_b64 = generate_qr_base64(table.qr_code_identifier)
    return QRGenerateResponse(
        table_id=table.id,
        table_number=table.table_number,
        qr_code_identifier=table.qr_code_identifier,
        qr_url=url,
        qr_image_base64=img_b64,
    )


# ---------- Staff ----------

@router.get("/staff", response_model=list[UserResponse])
def admin_list_staff(
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    return [UserResponse.model_validate(u) for u in UserRepository(db).list_all()]


@router.post("/staff", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def admin_create_staff(
    payload: UserCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    repo = UserRepository(db)
    if repo.get_by_email(payload.email):
        raise ConflictError("An account with this email already exists.")
    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        role=payload.role.value,
        is_active=True,
    )
    return UserResponse.model_validate(repo.create(user))


@router.put("/staff/{user_id}", response_model=UserResponse)
def admin_update_staff(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_guard),
):
    repo = UserRepository(db)
    user = repo.get_by_id(user_id)
    if not user:
        raise NotFoundError("Staff member not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "is_active" in updates and not updates["is_active"] and user.id == admin.id:
        raise BadRequestError("You cannot deactivate your own admin account.")
    if "email" in updates and updates["email"]:
        existing = repo.get_by_email(updates["email"])
        if existing and existing.id != user.id:
            raise ConflictError("Email is already in use.")
        user.email = updates["email"].lower().strip()
    if "full_name" in updates and updates["full_name"]:
        user.full_name = updates["full_name"].strip()
    if "role" in updates and updates["role"]:
        user.role = updates["role"].value
    if "is_active" in updates and updates["is_active"] is not None:
        user.is_active = updates["is_active"]
    if "password" in updates and updates["password"]:
        user.password_hash = hash_password(updates["password"])
    return UserResponse.model_validate(repo.update(user))


# ---------- Orders & Billing History ----------

@router.get("/orders", response_model=list[OrderResponse])
def admin_list_orders(
    status: Optional[str] = Query(None),
    on_date: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    statuses = [s.strip().upper() for s in status.split(",") if s.strip()] if status else None
    orders = OrderRepository(db).list_orders(statuses=statuses, on_date=on_date, limit=300)
    return [serialize_order(o) for o in orders]


@router.get("/bills", response_model=list[BillResponse])
def admin_list_bills(
    payment_status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_guard),
):
    bills = BillingRepository(db).list_all(payment_status=payment_status)
    return [serialize_bill(b) for b in bills]
