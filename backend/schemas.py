from pydantic import BaseModel, field_validator
from typing import Optional
from datetime import date


class SwapCarCreate(BaseModel):
    name: str
    stock_number: str
    chassis_number: str
    license_plate: Optional[str] = None
    is_registered: bool = False
    registration_book_location: Optional[str] = None
    buy_price: float = 0.0
    sell_price: Optional[float] = None


class CarCreate(BaseModel):
    stock_number: str
    name: str
    chassis_number: str
    license_plate: Optional[str] = None

    is_registered: bool = False
    registration_book_location: Optional[str] = None

    buy_price: float
    sell_price: Optional[float] = None


class CustomerCreate(BaseModel):
    name: str
    phone: str
    id_number: str
    address: str


class CustomerOut(BaseModel):
    id: int
    name: str
    phone: str
    id_number: str
    address: str

    class Config:
        from_attributes = True


class PaymentCreate(BaseModel):
    sale_id: int
    amount: float
    currency: str
    payment_date: date
    note: str | None = None


class SaleCreate(BaseModel):
    customer_id: int
    stock_number: str

    sale_type: str
    sale_price: float
    currency: str = "USD"

    deposit: float = 0.0
    swap_value: float = 0.0

    due_date: Optional[date] = None
    notes: Optional[str] = None

    swap_car: Optional[SwapCarCreate] = None

    @field_validator("sale_price", "deposit", "swap_value")
    @classmethod
    def non_negative(cls, v):
        if v < 0:
            raise ValueError("values cannot be negative")
        return v
