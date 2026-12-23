from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.table import CafeTable


router = APIRouter(prefix="/tables", tags=["tables"])


@router.get("/list_tables")
def tables(db: Session = Depends(get_db)):
    records = db.scalars(select(CafeTable).order_by(CafeTable.id)).all()
    if not records:
        return {"message": "No data found!!"}

    return {
        "tables": [
            {
                "id": record.id,
                "number": record.table_number,
                "status": "Available" if record.is_active else "Inactive",
                "qr_code_identifier": record.qr_code_identifier,
                "capacity": record.capacity,
            }
            for record in records
        ]
    }
