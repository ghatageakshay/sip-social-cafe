"""Idempotent development seed script for Nukkad Cafe.

Demo credentials are documented in README.md and only seeded when SEED_DEMO_DATA=true.
"""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.billing import Bill, PaymentMethod, PaymentStatus
from app.models.category import Category
from app.models.menu import MenuItem
from app.models.order import Order, OrderItem, OrderStatus, OrderStatusHistory
from app.models.table import CafeTable
from app.models.user import User, UserRole

COFFEE_CUSTOMIZATIONS = [
    {
        "name": "Size",
        "type": "single",
        "choices": [
            {"label": "Regular", "price_delta": 0},
            {"label": "Large", "price_delta": 50},
        ],
    },
    {
        "name": "Milk",
        "type": "single",
        "choices": [
            {"label": "Full Cream", "price_delta": 0},
            {"label": "Oat Milk", "price_delta": 60},
            {"label": "Almond Milk", "price_delta": 60},
        ],
    },
    {
        "name": "Extras",
        "type": "multi",
        "choices": [
            {"label": "Extra Espresso Shot", "price_delta": 55},
            {"label": "Vanilla Syrup", "price_delta": 40},
            {"label": "Hazelnut Syrup", "price_delta": 40},
        ],
    },
]

COLD_BEV_CUSTOMIZATIONS = [
    {
        "name": "Size",
        "type": "single",
        "choices": [
            {"label": "Regular", "price_delta": 0},
            {"label": "Tall", "price_delta": 50},
        ],
    },
    {
        "name": "Ice Level",
        "type": "single",
        "choices": [
            {"label": "Regular Ice", "price_delta": 0},
            {"label": "Less Ice", "price_delta": 0},
        ],
    },
    {
        "name": "Sweetness",
        "type": "single",
        "choices": [
            {"label": "Normal", "price_delta": 0},
            {"label": "Less Sweet", "price_delta": 0},
        ],
    },
]

FOOD_CUSTOMIZATIONS = [
    {
        "name": "Add-ons",
        "type": "multi",
        "choices": [
            {"label": "Extra Cheese", "price_delta": 45},
            {"label": "Jalapenos", "price_delta": 25},
            {"label": "Garlic Herb Dip", "price_delta": 35},
        ],
    },
    {
        "name": "Spice Level",
        "type": "single",
        "choices": [
            {"label": "Mild", "price_delta": 0},
            {"label": "Medium", "price_delta": 0},
            {"label": "Spicy", "price_delta": 0},
        ],
    },
]


def seed_database(db: Session) -> None:
    # 1. Users
    if db.query(User).count() == 0:
        db.add_all(
            [
                User(
                    full_name="Aarav Mehta",
                    email="admin@fablecafe.com",
                    password_hash=hash_password("Admin@123"),
                    role=UserRole.ADMIN.value,
                    is_active=True,
                ),
                User(
                    full_name="Neha Kapoor",
                    email="staff1@fablecafe.com",
                    password_hash=hash_password("Staff@123"),
                    role=UserRole.STAFF.value,
                    is_active=True,
                ),
                User(
                    full_name="Rohan Desai",
                    email="staff2@fablecafe.com",
                    password_hash=hash_password("Staff@123"),
                    role=UserRole.STAFF.value,
                    is_active=True,
                ),
                User(
                    full_name="Vikram Chef",
                    email="kitchen@fablecafe.com",
                    password_hash=hash_password("Kitchen@123"),
                    role=UserRole.KITCHEN.value,
                    is_active=True,
                ),
            ]
        )
        db.commit()

    # 2. Tables (10 tables)
    if db.query(CafeTable).count() == 0:
        capacities = [2, 2, 4, 4, 4, 4, 6, 6, 2, 8]
        db.add_all(
            [
                CafeTable(
                    table_number=f"Table {i:02d}",
                    qr_code_identifier=f"TBL-{i:02d}",
                    capacity=capacities[i - 1],
                    is_active=True,
                )
                for i in range(1, 11)
            ]
        )
        db.commit()

    # 3. Categories (6 categories)
    if db.query(Category).count() == 0:
        db.add_all(
            [
                Category(name="Coffee & Kaapi", description="Espresso favourites and South Indian filter coffee", sort_order=1),
                Category(name="Chai & Tea", description="Cutting chai, kulhad chai and comforting infusions", sort_order=2),
                Category(name="Chillers & Lassi", description="Nimbu pani, jaljeera, lassi and chilled café favourites", sort_order=3),
                Category(name="Chaat & Snacks", description="Street corner classics, crisp bites and chutney", sort_order=4),
                Category(name="Street Plates", description="Filling rolls, pav and North Indian favourites", sort_order=5),
                Category(name="Mithai", description="Indian sweets and chilled treats", sort_order=6),
            ]
        )
        db.commit()

    category_renames = {
        "Coffee": "Coffee & Kaapi",
        "Tea": "Chai & Tea",
        "Cold Beverages": "Chillers & Lassi",
        "Snacks": "Chaat & Snacks",
        "Main Course": "Street Plates",
        "Desserts": "Mithai",
    }
    category_descriptions = {
        "Coffee & Kaapi": "Espresso favourites and South Indian filter coffee",
        "Chai & Tea": "Cutting chai, kulhad chai and comforting infusions",
        "Chillers & Lassi": "Nimbu pani, jaljeera, lassi and chilled café favourites",
        "Chaat & Snacks": "Street corner classics, crisp bites and chutney",
        "Street Plates": "Filling rolls, pav and North Indian favourites",
        "Mithai": "Indian sweets and chilled treats",
    }
    category_rows = db.scalars(select(Category)).all()
    existing_category_names = {category.name for category in category_rows}
    for category in category_rows:
        target_name = category_renames.get(category.name)
        if target_name and target_name not in existing_category_names:
            category.name = target_name
        if category.name in category_descriptions:
            category.description = category_descriptions[category.name]
    db.flush()
    cat_map = {c.name: c.id for c in db.scalars(select(Category)).all()}

    # 4. Menu items (28 items). Legacy defaults below are renamed in place so
    # historical OrderItem snapshots keep their old names, amounts and FK.
    items_data = [
            # Coffee (6)
            ("Coffee & Kaapi", "South Indian Filter Kaapi", "Strong chicory coffee, slow-dripped and poured high with sweet frothy milk.", 150, 5, "https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto%2Cw_500/1b580cbb8697c0e1537c2a189e679147", COFFEE_CUSTOMIZATIONS),
            ("Coffee & Kaapi", "Cappuccino", "Double espresso balanced with velvety steamed milk and thick microfoam.", 190, 6, "https://images.unsplash.com/photo-1572449043416-55f4685c9bb7?auto=format&fit=crop&w=800&q=80", COFFEE_CUSTOMIZATIONS),
            ("Coffee & Kaapi", "Cafe Latte", "Smooth house espresso folded into silky steamed milk with light foam.", 210, 6, "https://images.unsplash.com/photo-1561043433-aaf687c4cf04?auto=format&fit=crop&w=800&q=80", COFFEE_CUSTOMIZATIONS),
            ("Coffee & Kaapi", "Americano", "Rich double shot of espresso lengthened with crisp filtered hot water.", 160, 4, "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80", COFFEE_CUSTOMIZATIONS),
            ("Coffee & Kaapi", "Flat White", "Ristretto shots topped with fine glossy microfoam for bold sweetness.", 220, 6, "https://images.unsplash.com/photo-1577968897966-3d4325b36b61?auto=format&fit=crop&w=800&q=80", COFFEE_CUSTOMIZATIONS),
            ("Coffee & Kaapi", "Jaggery Mocha", "House espresso with dark cocoa, steamed milk and a mellow jaggery finish.", 240, 7, "https://images.unsplash.com/photo-1578314675249-a6910f80cc4e?auto=format&fit=crop&w=800&q=80", COFFEE_CUSTOMIZATIONS),

            # Tea (4)
            ("Chai & Tea", "Cutting Chai", "Kadak Assam chai simmered with ginger and cardamom, served street-side style.", 90, 6, "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80", None),
            ("Chai & Tea", "Masala Chai", "Assam black tea simmered with crushed cardamom, ginger, clove and whole milk.", 130, 7, "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=800&q=80", None),
            ("Chai & Tea", "Kulhad Adrak Chai", "Ginger-forward milk tea poured into an earthy clay kulhad.", 140, 7, "https://images.unsplash.com/photo-1564890369478-c89ca6d9cde9?auto=format&fit=crop&w=800&q=80", None),
            ("Chai & Tea", "Kesar Elaichi Doodh", "Warm milk infused with saffron, green cardamom and a touch of honey.", 160, 6, "https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?auto=format&fit=crop&w=800&q=80", None),

            # Cold Beverages (5)
            ("Chillers & Lassi", "Mango Lassi", "Thick dahi blended with ripe mango, a pinch of cardamom and ice.", 190, 3, "https://images.unsplash.com/photo-1570197788417-0e82375c9371?auto=format&fit=crop&w=900&q=85", COLD_BEV_CUSTOMIZATIONS),
            ("Chillers & Lassi", "Masala Nimbu Soda", "Fresh lime, kala namak and roasted jeera topped with fizzy soda.", 130, 3, "https://images.unsplash.com/photo-1523677011781-c91d1bbe2f9e?auto=format&fit=crop&w=800&q=80", COLD_BEV_CUSTOMIZATIONS),
            ("Chillers & Lassi", "Jaljeera Cooler", "Tart mint and tamarind cooler with toasted cumin and black salt.", 140, 3, "https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&w=800&q=80", COLD_BEV_CUSTOMIZATIONS),
            ("Chillers & Lassi", "Rose Falooda", "Chilled rose milk layered with basil seeds, vermicelli and vanilla scoop.", 220, 5, "https://images.unsplash.com/photo-1542990253-a781e04c0082?auto=format&fit=crop&w=800&q=80", None),
            ("Chillers & Lassi", "Sweet Lime Shikanji", "North Indian nimbu pani with fresh mint and a bright masala finish.", 120, 3, "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=800&q=80", COLD_BEV_CUSTOMIZATIONS),

            # Snacks (4)
            ("Chaat & Snacks", "Mumbai Vada Pav", "Spiced potato vada tucked into a soft pav with dry garlic chutney and fried chilli.", 110, 8, "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1000&q=85", FOOD_CUSTOMIZATIONS),
            ("Chaat & Snacks", "Dahi Puri Chaat", "Crisp puris filled with potato, chilled yoghurt, tamarind and green chutney.", 180, 8, "https://cdn.mygingergarlickitchen.com/images/800px/800px-dahi-puri-recipe-8.jpg", FOOD_CUSTOMIZATIONS),
            ("Chaat & Snacks", "Pav Bhaji", "Mumbai-style mashed vegetable bhaji with butter-toasted pav and onion-lime.", 220, 12, "https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=1000&q=85", FOOD_CUSTOMIZATIONS),
            ("Chaat & Snacks", "Samosa Chaat", "Crushed Punjabi samosas dressed with chole, yoghurt, chutneys and sev.", 190, 8, "https://cdn.shopify.com/s/files/1/1785/5627/files/origin_of_samosa_chaat_1000x.jpg?v=1710634447", FOOD_CUSTOMIZATIONS),

            # Main Course (5)
            ("Street Plates", "Bombay Masala Toastie", "Griddled chutney sandwich stacked with spiced potato, tomato and crisp sev.", 220, 10, "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80", FOOD_CUSTOMIZATIONS),
            ("Street Plates", "Paneer Kathi Roll", "Tandoori paneer, pickled onion and mint chutney wrapped in a flaky paratha.", 280, 12, "https://images.unsplash.com/photo-1553909489-cd47e0907980?auto=format&fit=crop&w=800&q=80", FOOD_CUSTOMIZATIONS),
            ("Street Plates", "Chole Kulche", "Slow-cooked Amritsari chole with soft kulche, onion laccha and achaar.", 260, 14, "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=1000&q=85", FOOD_CUSTOMIZATIONS),
            ("Street Plates", "Delhi Aloo Tikki Chaat", "Crisp potato patties with chole, whipped yoghurt, chutneys and crunchy sev.", 240, 12, "https://www.cookwithmanali.com/wp-content/uploads/2014/08/Aloo-Tikki-Recipe.jpg", FOOD_CUSTOMIZATIONS),
            ("Street Plates", "Masala Dosa & Chutney", "Golden rice-lentil dosa filled with potato masala and served with coconut chutney.", 270, 15, "https://dineout-media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto%2Cw_600%2Ch_468/v1669037563/pz1plv3qopsdgu5lyuuw.jpg", FOOD_CUSTOMIZATIONS),

            # Desserts (4)
            ("Mithai", "Kulfi Falooda", "Creamy malai kulfi with rose syrup, basil seeds and silky falooda noodles.", 230, 5, "https://images.unsplash.com/photo-1567206563064-6f60f40a2b57?auto=format&fit=crop&w=900&q=85", None),
            ("Mithai", "Jalebi Rabri", "Warm saffron jalebi paired with slow-reduced, cardamom-scented rabri.", 210, 8, "https://images.unsplash.com/photo-1597733153203-a54d0fbc47de?auto=format&fit=crop&fm=jpg&q=80&w=1000", None),
            ("Mithai", "Gulab Jamun", "Soft khoya dumplings soaked in fragrant rose and cardamom syrup.", 160, 5, "https://images.unsplash.com/photo-1666190092159-3171cf0fbb6b?auto=format&fit=crop&w=800&q=80", None),
            ("Mithai", "Kesar Shrikhand", "Strained yoghurt whipped with saffron, pistachio and a little cardamom.", 190, 5, "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80", None),
    ]

    legacy_item_renames = {
        "Spanish Cortado": "Jaggery Mocha",
        "Classic Mocha": "South Indian Filter Kaapi",
        "Himalayan Green Tea": "Kulhad Adrak Chai",
        "Matcha Latte": "Kesar Elaichi Doodh",
        "Ginger Honey Tea": "Cutting Chai",
        "Signature Cold Brew": "Mango Lassi",
        "Iced Vanilla Latte": "Masala Nimbu Soda",
        "Belgian Iced Chocolate": "Jaljeera Cooler",
        "Mint Cucumber Lemonade": "Rose Falooda",
        "Peach Iced Tea": "Sweet Lime Shikanji",
        "Peri Peri Truffle Fries": "Mumbai Vada Pav",
        "Corn & Cheese Bites": "Dahi Puri Chaat",
        "Garlic Herb Bruschetta": "Pav Bhaji",
        "Butter Croissant": "Samosa Chaat",
        "Grilled Veg Pesto Sandwich": "Bombay Masala Toastie",
        "Fable Club Sandwich": "Paneer Kathi Roll",
        "Smoky Paneer Flatbread": "Chole Kulche",
        "Margherita Sourdough Pizza": "Delhi Aloo Tikki Chaat",
        "Creamy Alfredo Penne": "Masala Dosa & Chutney",
        "Warm Chocolate Lava Cake": "Kulfi Falooda",
        "Espresso Tiramisu": "Jalebi Rabri",
        "Burnt Basque Cheesecake": "Gulab Jamun",
        "Walnut Fudge Brownie": "Kesar Shrikhand",
    }
    item_data_by_name = {row[1]: row for row in items_data}
    current_items = db.scalars(select(MenuItem)).all()
    current_names = {item.name for item in current_items}
    for item in current_items:
        replacement = legacy_item_renames.get(item.name)
        if replacement and replacement in item_data_by_name:
            if replacement in current_names:
                item.is_available = False
                continue
            cat, name, desc, price, prep, img, cust = item_data_by_name[replacement]
            item.name = name
            item.category_id = cat_map[cat]
            item.description = desc
            item.price = Decimal(str(price))
            item.prep_time_minutes = prep
            item.image_url = img
            item.customization_options = cust
            current_names.add(name)

    # Keep seeded menu photos in sync for existing databases. This makes image
    # refreshes apply automatically instead of only affecting newly added rows.
    for item in db.scalars(select(MenuItem)).all():
        item_data = item_data_by_name.get(item.name)
        if item_data:
            item.image_url = item_data[5]

    current_names = {item.name for item in db.scalars(select(MenuItem)).all()}
    for cat, name, desc, price, prep, img, cust in items_data:
        if name in current_names:
            continue
        db.add(MenuItem(
            category_id=cat_map[cat],
            name=name,
            description=desc,
            price=Decimal(str(price)),
            prep_time_minutes=prep,
            image_url=img,
            is_available=True,
            is_veg=True,
            customization_options=cust,
        ))
    db.commit()

    # 5. Sample Orders across lifecycle stages so dashboards are immediately demonstrable
    if db.query(Order).count() == 0:
        now = datetime.now(timezone.utc)
        today = now.strftime("%y%m%d")
        tables = {t.qr_code_identifier: t for t in db.scalars(select(CafeTable)).all()}
        menu = {m.name: m for m in db.scalars(select(MenuItem)).all()}
        staff = db.scalar(select(User).where(User.email == "staff1@fablecafe.com"))
        chef = db.scalar(select(User).where(User.email == "kitchen@fablecafe.com"))

        def make_order(num: str, qr: str, status: str, lines: list[tuple[str, int]], mins_ago: int, instructions: str = "", bill_req: bool = False):
            items = []
            subtotal = Decimal("0.00")
            for name, qty in lines:
                mi = menu[name]
                unit = Decimal(str(mi.price))
                total = unit * qty
                subtotal += total
                items.append(
                    OrderItem(
                        menu_item_id=mi.id,
                        item_name=mi.name,
                        unit_price=unit,
                        quantity=qty,
                        total_price=total,
                    )
                )
            tax = (subtotal * Decimal("0.05")).quantize(Decimal("0.01"))
            created = now - timedelta(minutes=mins_ago)
            order = Order(
                order_number=num,
                table_id=tables[qr].id,
                status=status,
                subtotal=subtotal,
                tax_amount=tax,
                total_amount=subtotal + tax,
                special_instructions=instructions or None,
                bill_requested=bill_req,
                bill_requested_at=(now - timedelta(minutes=2)) if bill_req else None,
                created_at=created,
                updated_at=now,
                accepted_at=(created + timedelta(minutes=2)) if status in {"ACCEPTED", "PREPARING", "READY", "SERVED", "COMPLETED"} else None,
                preparing_at=(created + timedelta(minutes=4)) if status in {"PREPARING", "READY", "SERVED", "COMPLETED"} else None,
                ready_at=(created + timedelta(minutes=11)) if status in {"READY", "SERVED", "COMPLETED"} else None,
                served_at=(created + timedelta(minutes=14)) if status in {"SERVED", "COMPLETED"} else None,
                completed_at=(created + timedelta(minutes=30)) if status == "COMPLETED" else None,
                items=items,
                history=[
                    OrderStatusHistory(
                        previous_status=None,
                        new_status=OrderStatus.PLACED.value,
                        changed_by=None,
                        changed_at=created,
                        remarks="Order placed via QR menu.",
                    )
                ],
            )
            if status != OrderStatus.PLACED.value:
                order.history.append(
                    OrderStatusHistory(
                        previous_status=OrderStatus.PLACED.value,
                        new_status=OrderStatus.ACCEPTED.value,
                        changed_by=staff.id if staff else None,
                        changed_at=created + timedelta(minutes=2),
                        remarks="Accepted and sent to kitchen.",
                    )
                )
            if status in {"PREPARING", "READY", "SERVED", "COMPLETED"}:
                order.history.append(
                    OrderStatusHistory(
                        previous_status=OrderStatus.ACCEPTED.value,
                        new_status=OrderStatus.PREPARING.value,
                        changed_by=chef.id if chef else None,
                        changed_at=created + timedelta(minutes=4),
                        remarks="Preparation started.",
                    )
                )
            if status in {"READY", "SERVED", "COMPLETED"}:
                order.history.append(
                    OrderStatusHistory(
                        previous_status=OrderStatus.PREPARING.value,
                        new_status=OrderStatus.READY.value,
                        changed_by=chef.id if chef else None,
                        changed_at=created + timedelta(minutes=11),
                        remarks="Order ready for pickup.",
                    )
                )
            db.add(order)
            db.flush()
            return order

        make_order(f"ORD-{today}-0001", "TBL-01", OrderStatus.PLACED.value, [("Cappuccino", 2), ("Samosa Chaat", 1)], 4, "Serve coffee extra hot")
        make_order(f"ORD-{today}-0002", "TBL-03", OrderStatus.ACCEPTED.value, [("Delhi Aloo Tikki Chaat", 1), ("Mango Lassi", 2)], 7, "Less ice in lassi")
        make_order(f"ORD-{today}-0003", "TBL-04", OrderStatus.PREPARING.value, [("Bombay Masala Toastie", 1), ("Masala Chai", 2)], 12)
        make_order(f"ORD-{today}-0004", "TBL-06", OrderStatus.READY.value, [("Jalebi Rabri", 1), ("Flat White", 1)], 15)
        make_order(f"ORD-{today}-0005", "TBL-02", OrderStatus.SERVED.value, [("Paneer Kathi Roll", 1), ("Sweet Lime Shikanji", 2)], 26, bill_req=True)
        completed_order = make_order(f"ORD-{today}-0006", "TBL-08", OrderStatus.COMPLETED.value, [("Masala Dosa & Chutney", 2), ("Kulfi Falooda", 1), ("Cafe Latte", 2)], 55)

        db.add(
            Bill(
                bill_number=f"BILL-{today}-0001",
                order_id=completed_order.id,
                subtotal=completed_order.subtotal,
                tax_amount=completed_order.tax_amount,
                discount_amount=Decimal("0.00"),
                total_amount=completed_order.total_amount,
                payment_status=PaymentStatus.PAID.value,
                payment_method=PaymentMethod.ONLINE.value,
                generated_at=now - timedelta(minutes=28),
                paid_at=now - timedelta(minutes=25),
            )
        )
        db.commit()
