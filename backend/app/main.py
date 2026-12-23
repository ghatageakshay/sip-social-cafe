import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

import app.models  # noqa: F401 - register all ORM models on Base metadata
from app.core.config import settings
from app.db.base import Base
from app.db.seed import seed_database
from app.db.session import SessionLocal, engine
from app.routers import admin, auth, billing, customer, kitchen, menu, orders, staff, websocket
from app.websocket.manager import manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    manager.set_event_loop(asyncio.get_running_loop())
    Base.metadata.create_all(bind=engine)
    if settings.SEED_DEMO_DATA:
        db = SessionLocal()
        try:
            seed_database(db)
        finally:
            db.close()
    yield


app = FastAPI(
    title=f"{settings.PROJECT_NAME} API",
    version=settings.API_VERSION,
    description="QR-Based Smart Café Management & Ordering System API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Runtime uploads use a separately mountable directory. Mount it first so the
# more specific route takes precedence over the catalog asset directory.
app.mount(
    "/uploads/runtime",
    StaticFiles(directory=str(settings.RUNTIME_UPLOAD_DIR)),
    name="runtime-uploads",
)
app.mount("/uploads", StaticFiles(directory=str(settings.UPLOAD_DIR)), name="uploads")

# Register all application routers
app.include_router(auth.router)
app.include_router(customer.router)
app.include_router(menu.router)
app.include_router(orders.router)
app.include_router(staff.router)
app.include_router(kitchen.router)
app.include_router(billing.router)
app.include_router(admin.router)
app.include_router(websocket.router)


@app.get("/")
def root():
    return {
        "name": settings.PROJECT_NAME,
        "version": settings.API_VERSION,
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health():
    db_status = "ok"
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as exc:
        db_status = f"error: {exc.__class__.__name__}"
    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "database": db_status,
        "service": settings.PROJECT_NAME,
    }
