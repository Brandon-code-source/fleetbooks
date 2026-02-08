from sqlalchemy import Column, Integer, Float, Date, String, ForeignKey
from database import Base


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)

    sale_id = Column(Integer, ForeignKey("sales.id"), nullable=False)

    amount = Column(Float, nullable=False)
    currency = Column(String, nullable=False)

    payment_date = Column(Date, nullable=False)
    note = Column(String, nullable=True)
