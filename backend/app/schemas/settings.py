from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class BillSettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    cafe_name: str = "SIP & SOCIAL"
    receipt_title: str = "SALES RECEIPT"
    gstin: Optional[str] = None
    tax_label: str = "GST"
    footer_line_1: str = "Thank you for dining with us."
    footer_line_2: Optional[str] = "SIP | SOCIALIZE | SAVOUR"
    show_bill_number: bool = False
    show_gstin: bool = False
    show_payment_method: bool = True


class BillSettingsUpdate(BaseModel):
    cafe_name: str = Field(..., min_length=1, max_length=120)
    receipt_title: str = Field("SALES RECEIPT", min_length=1, max_length=80)
    gstin: Optional[str] = Field(None, max_length=40)
    tax_label: str = Field("GST", min_length=1, max_length=40)
    footer_line_1: str = Field("Thank you for dining with us.", max_length=200)
    footer_line_2: Optional[str] = Field(None, max_length=200)
    show_bill_number: bool = False
    show_gstin: bool = False
    show_payment_method: bool = True
