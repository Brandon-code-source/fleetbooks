from sqlalchemy import Column, Integer, String, Float, Boolean
from database import Base


class Car(Base):
    __tablename__ = "cars"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String, nullable=False)
    stock_number = Column(String, nullable=False, unique=True)
    chassis_number = Column(String, nullable=False, unique=True)
    license_plate = Column(String, nullable=True)

    is_registered = Column(Boolean, default=False)

    # 🔥 NEW
    registration_book_location = Column(String, nullable=True)

    buy_price = Column(Float, nullable=False)
    sell_price = Column(Float, nullable=True)

    status = Column(String, default="IN_STOCK")
    # IN_STOCK | SOLD | SWAPPED_OUT
