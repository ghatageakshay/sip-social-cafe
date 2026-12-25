"""Copy the active local categories and menu items into a Neon database.

Run from the backend directory. Preview is the default; pass --apply to perform
the import and type the confirmation phrase when prompted.
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, select
from sqlalchemy.engine import URL
from sqlalchemy.orm import Session, joinedload

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.models.category import Category
from app.models.menu import MenuItem


load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def make_neon_url(value: str) -> str:
    value = value.strip()
    if value.startswith("postgres://"):
        return value.replace("postgres://", "postgresql+psycopg2://", 1)
    if value.startswith("postgresql://"):
        return value.replace("postgresql://", "postgresql+psycopg2://", 1)
    if value.startswith("postgresql+psycopg2://"):
        return value
    raise ValueError("NEON_DATABASE_URL must be a PostgreSQL connection string.")


def local_engine():
    required = ["DB_USER", "DB_HOST", "DB_NAME"]
    missing = [key for key in required if not os.getenv(key)]
    if missing:
        raise RuntimeError(f"Local DB settings missing in backend/.env: {', '.join(missing)}")
    local_url = URL.create(
        "postgresql+psycopg2",
        username=os.environ["DB_USER"],
        password=os.getenv("DB_PASSWORD", ""),
        host=os.environ["DB_HOST"],
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.environ["DB_NAME"],
    )
    return create_engine(local_url, pool_pre_ping=True)


def normalized(value: str) -> str:
    return value.strip().casefold()


def read_local_menu(source: Session):
    categories = list(source.scalars(
        select(Category)
        .where(Category.is_active.is_(True))
        .order_by(Category.sort_order, Category.id)
    ).all())
    category_ids = {category.id for category in categories}
    items = list(source.scalars(
        select(MenuItem)
        .options(joinedload(MenuItem.category))
        .where(MenuItem.is_available.is_(True), MenuItem.category_id.in_(category_ids))
        .order_by(MenuItem.category_id, MenuItem.id)
    ).unique().all()) if category_ids else []
    uploads_dir = Path(__file__).resolve().parents[1] / "uploads"
    missing_assets = [
        item.image_url
        for item in items
        if item.image_url and item.image_url.startswith("/uploads/")
        and not (uploads_dir / item.image_url.removeprefix("/uploads/")).is_file()
    ]
    if missing_assets:
        raise RuntimeError("Local menu references missing upload files: " + ", ".join(missing_assets))
    return categories, items


def apply_menu(target: Session, categories: list[Category], items: list[MenuItem]):
    target_categories = list(target.scalars(select(Category)).all())
    target_items = list(target.scalars(select(MenuItem)).all())
    category_by_name = {normalized(row.name): row for row in target_categories}
    item_by_name = {}
    for row in target_items:
        item_by_name.setdefault(normalized(row.name), row)

    for row in target_categories:
        row.is_active = False
    for row in target_items:
        row.is_available = False

    mapped_categories = {}
    for local in categories:
        category = category_by_name.get(normalized(local.name))
        if category is None:
            category = Category(name=local.name)
            target.add(category)
        category.name = local.name
        category.description = local.description
        category.sort_order = local.sort_order
        category.is_active = True
        mapped_categories[local.id] = category
    target.flush()

    added = 0
    updated = 0
    for local in items:
        item = item_by_name.get(normalized(local.name))
        if item is None:
            item = MenuItem(name=local.name, price=local.price)
            target.add(item)
            item_by_name[normalized(local.name)] = item
            added += 1
        else:
            updated += 1
        item.category_id = mapped_categories[local.category_id].id
        item.name = local.name
        item.description = local.description
        item.price = local.price
        item.image_url = local.image_url
        item.is_available = True
        item.is_veg = local.is_veg
        item.prep_time_minutes = local.prep_time_minutes
        item.customization_options = local.customization_options

    return added, updated, len(target_categories), len(target_items)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="apply the menu sync after typed confirmation")
    args = parser.parse_args()

    neon_url = os.getenv("NEON_DATABASE_URL")
    if args.apply and not neon_url:
        raise RuntimeError("Set NEON_DATABASE_URL to the Neon connection string before applying the sync.")
    source_engine = local_engine()
    target_engine = create_engine(make_neon_url(neon_url), pool_pre_ping=True) if neon_url else None
    try:
        with Session(source_engine) as source:
            categories, items = read_local_menu(source)
            print(f"Local source: {len(categories)} active categories, {len(items)} available menu items")
            print("Categories:")
            for category in categories:
                print(f"  {category.sort_order}. {category.name}")
            print("Items:")
            for item in items:
                print(f"  [{item.category.name}] {item.name} - {item.price}")

            if not args.apply:
                if target_engine:
                    with Session(target_engine) as target:
                        print(f"Neon target: reachable; currently {target.query(Category).count()} categories and {target.query(MenuItem).count()} menu items")
                else:
                    print("Neon target not connected in preview mode.")
                print("Preview only. Set NEON_DATABASE_URL and re-run with --apply to write these menu changes to Neon.")
                return

            print("\nThis sync deactivates current Neon categories/items not present in the local available menu.")
            print("It does not delete menu rows or modify orders, order history, bills, users, or tables.")
            if input("Type SYNC LOCAL MENU TO NEON to continue: ").strip() != "SYNC LOCAL MENU TO NEON":
                print("Cancelled; Neon was not changed.")
                return

            with Session(target_engine) as target:
                with target.begin():
                    added, updated, old_categories, old_items = apply_menu(target, categories, items)
            print(f"Menu sync complete: {added} items added, {updated} items updated.")
            print(f"Existing {old_categories} category rows and {old_items} item rows were retained; unused ones are inactive.")
    finally:
        source_engine.dispose()
        if target_engine:
            target_engine.dispose()


if __name__ == "__main__":
    main()
