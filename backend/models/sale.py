from sqlalchemy import Column, Integer, String, Float, Date, ForeignKey
from sqlalchemy.orm import relationship
from database import Base


class Sale(Base):
    __tablename__ = "sales"

    id = Column(Integer, primary_key=True, index=True)

    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    car_id = Column(Integer, ForeignKey("cars.id"), nullable=False)

    sale_type = Column(String, nullable=False)  # CASH | CREDIT | SWAP | SWAP_TOPUP

    sale_price = Column(Float, nullable=False)
    currency = Column(String, nullable=False)

    deposit = Column(Float, default=0)
    swap_value = Column(Float, default=0)

    balance = Column(Float, nullable=False)
    due_date = Column(Date, nullable=True)
    notes = Column(String, nullable=True)

    status = Column(String, default="OPEN")  # OPEN | PAID | OVERDUE

    customer = relationship("Customer")
    car = relationship("Car")
