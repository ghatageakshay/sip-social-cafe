from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.db.session import get_db
from app.repositories.menu_repository import MenuRepository
from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.services.serializers import serialize_menu_item

router = APIRouter(prefix="/api/menu", tags=["Menu"])


@router.get("/categories", response_model=list[CategoryResponse])
def list_categories(db: Session = Depends(get_db)):
    return [
        CategoryResponse.model_validate(c)
        for c in MenuRepository(db).list_categories(active_only=True)
    ]


@router.get("", response_model=list[MenuItemResponse])
def list_items(
    category_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    items = MenuRepository(db).list_items(category_id=category_id, search=search)
    return [serialize_menu_item(i) for i in items]


@router.get("/{item_id}", response_model=MenuItemResponse)
def get_item(item_id: int, db: Session = Depends(get_db)):
    item = MenuRepository(db).get_item(item_id)
    if not item:
        raise NotFoundError("Menu item not found.")
    return serialize_menu_item(item)
