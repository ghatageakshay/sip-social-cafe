import base64
from io import BytesIO

import qrcode

from app.core.config import settings


def build_table_qr_url(qr_identifier: str) -> str:
    return f"{settings.FRONTEND_BASE_URL}/menu/{qr_identifier}"


def generate_qr_base64(qr_identifier: str) -> tuple[str, str]:
    url = build_table_qr_url(qr_identifier)
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=10,
        border=3,
    )
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#145B43", back_color="#FFFDF7")
    buf = BytesIO()
    img.save(buf, format="PNG")
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return url, f"data:image/png;base64,{encoded}"
