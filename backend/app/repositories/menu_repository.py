from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.category import Category
from app.models.menu import MenuItem


class MenuRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_categories(self, active_only: bool = True) -> list[Category]:
        stmt = select(Category)
        if active_only:
            stmt = stmt.where(Category.is_active.is_(True))
        return list(self.db.scalars(stmt.order_by(Category.sort_order.asc(), Category.id.asc())).all())

    def get_category(self, category_id: int) -> Optional[Category]:
        return self.db.get(Category, category_id)

    def get_category_by_name(self, name: str) -> Optional[Category]:
        return self.db.scalar(
            select(Category).where(func.lower(Category.name) == name.strip().lower())
        )

    def create_category(self, category: Category) -> Category:
        self.db.add(category)
        self.db.commit()
        self.db.refresh(category)
        return category

    def list_items(
        self,
        category_id: Optional[int] = None,
        available_only: bool = False,
        search: Optional[str] = None,
    ) -> list[MenuItem]:
        stmt = select(MenuItem).options(joinedload(MenuItem.category))
        if category_id is not None:
            stmt = stmt.where(MenuItem.category_id == category_id)
        if available_only:
            stmt = stmt.where(MenuItem.is_available.is_(True))
        if search:
            term = f"%{search.strip().lower()}%"
            stmt = stmt.where(
                func.lower(MenuItem.name).like(term)
                | func.lower(MenuItem.description).like(term)
            )
        return list(
            self.db.scalars(
                stmt.order_by(MenuItem.category_id.asc(), MenuItem.name.asc())
            ).unique().all()
        )

    def get_item(self, item_id: int) -> Optional[MenuItem]:
        return self.db.scalar(
            select(MenuItem)
            .options(joinedload(MenuItem.category))
            .where(MenuItem.id == item_id)
        )

    def create_item(self, item: MenuItem) -> MenuItem:
        self.db.add(item)
        self.db.commit()
        return self.get_item(item.id)

    def update_item(self, item: MenuItem) -> MenuItem:
        self.db.commit()
        return self.get_item(item.id)

    def delete_item(self, item: MenuItem) -> None:
        self.db.delete(item)
        self.db.commit()
