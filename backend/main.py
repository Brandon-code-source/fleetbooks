from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List

from database import engine, Base, SessionLocal
from models.car import Car
from models.customer import Customer
from models.sale import Sale
from models.payment import Payment
from schemas import (
    CarCreate,
    CustomerCreate,
    CustomerOut,
    SaleCreate,
    PaymentCreate,
    CarUpdate,
)

app = FastAPI()

# ✅ CORS (frontend can call backend)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.get("/")
def root():
    return {"status": "FleetBooks backend running ✅"}


# ----------------------------
# Cars
# ----------------------------
@app.get("/cars")
def list_cars(db: Session = Depends(get_db)):
    return db.query(Car).all()


@app.post("/cars")
def create_car(car: CarCreate, db: Session = Depends(get_db)):
    new_car = Car(
        name=car.name,
        stock_number=car.stock_number,
        chassis_number=car.chassis_number,
        license_plate=car.license_plate,
        is_registered=car.is_registered,
        registration_book_location=car.registration_book_location,
        buy_price=car.buy_price,
        sell_price=car.sell_price,
    )
    db.add(new_car)
    db.commit()
    db.refresh(new_car)
    return new_car


# ----------------------------
# Customers
# ----------------------------
@app.post("/customers", response_model=CustomerOut)
def create_customer(customer: CustomerCreate, db: Session = Depends(get_db)):
    new_customer = Customer(
        name=customer.name,
        phone=customer.phone,
        id_number=customer.id_number,
        address=customer.address,
    )
    db.add(new_customer)
    db.commit()
    db.refresh(new_customer)
    return new_customer


@app.get("/customers", response_model=List[CustomerOut])
def list_customers(db: Session = Depends(get_db)):
    return db.query(Customer).all()


# ----------------------------
# Sales
# ----------------------------
@app.get("/sales")
def list_sales(db: Session = Depends(get_db)):
    return db.query(Sale).all()


@app.post("/sales")
def create_sale(sale: SaleCreate, db: Session = Depends(get_db)):

    car = db.query(Car).filter(Car.id == sale.car_id).first()
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")

    customer = db.query(Customer).filter(Customer.id == sale.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    existing_sale = db.query(Sale).filter(Sale.car_id == sale.car_id).first()
    if existing_sale:
        raise HTTPException(
            status_code=400, detail="This car already has a sale record"
        )

    swap_in_car_id = None
    if sale.sale_type in ["SWAP", "SWAP_TOPUP"]:
        if sale.swap_car is None:
            raise HTTPException(
                status_code=400,
                detail="swap_car details are required for SWAP/SWAP_TOPUP",
            )

        swap_car = Car(
            name=sale.swap_car.name,
            chassis_number=sale.swap_car.chassis_number,
            license_plate=sale.swap_car.license_plate,
            is_registered=sale.swap_car.is_registered,
            registration_book_location=sale.swap_car.registration_book_location,
            buy_price=sale.swap_car.buy_price,
            sell_price=sale.swap_car.sell_price,
            status="IN_STOCK",
        )
        db.add(swap_car)
        db.commit()
        db.refresh(swap_car)

        swap_in_car_id = (
            swap_car.id
        )  # ✅ FIXED (if you add column later, you can store it)

    total_paid = sale.deposit + sale.swap_value
    if total_paid > sale.sale_price:
        raise HTTPException(
            status_code=400, detail="deposit + swap_value cannot exceed sale_price"
        )

    balance = sale.sale_price - total_paid
    status = "PAID" if balance == 0 else "OPEN"

    new_sale = Sale(
        customer_id=sale.customer_id,
        car_id=sale.car_id,
        sale_type=sale.sale_type,
        sale_price=sale.sale_price,
        currency=sale.currency,
        deposit=sale.deposit,
        swap_value=sale.swap_value,
        balance=balance,
        due_date=sale.due_date,
        notes=sale.notes,
        status=status,
        # swap_in_car_id=swap_in_car_id,  # add to model later if you want
    )

    car.status = "SOLD" if balance == 0 else "ON_CREDIT"

    db.add(new_sale)
    db.commit()
    db.refresh(new_sale)
    return new_sale


# ----------------------------
# Payments
# ----------------------------
@app.post("/payments")
def create_payment(payment: PaymentCreate, db: Session = Depends(get_db)):
    sale = db.query(Sale).filter(Sale.id == payment.sale_id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")

    if payment.amount <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be > 0")

    sale.balance -= payment.amount
    if sale.balance <= 0:
        sale.balance = 0
        sale.status = "PAID"

        car = db.query(Car).filter(Car.id == sale.car_id).first()
        if car:
            car.status = "SOLD"

    new_payment = Payment(
        sale_id=payment.sale_id,
        amount=payment.amount,
        currency=payment.currency,
        payment_date=payment.payment_date,
        note=payment.note,
    )

    db.add(new_payment)
    db.commit()
    db.refresh(new_payment)

    return {
        "payment": new_payment,
        "remaining_balance": sale.balance,
        "sale_status": sale.status,
    }


@app.patch("/cars/{car_id}")
def update_car(car_id: int, payload: CarUpdate, db: Session = Depends(get_db)):
    car = db.query(Car).filter(Car.id == car_id).first()
    if not car:
        return {"error": "Car not found"}

    data = payload.model_dump(exclude_unset=True)

    # Apply updates
    for k, v in data.items():
        setattr(car, k, v)

    db.commit()
    db.refresh(car)
    return car


@app.delete("/cars/{car_id}")
def delete_car(car_id: int, db: Session = Depends(get_db)):
    car = db.query(Car).filter(Car.id == car_id).first()
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")
    db.delete(car)
    db.commit()
    return {"message": "Car deleted"}


@app.delete("/customers/{customer_id}")
def delete_customer(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    db.delete(customer)
    db.commit()
    return {"message": "Customer deleted"}


@app.delete("/sales/{sale_id}")
def delete_sale(sale_id: int, db: Session = Depends(get_db)):
    sale = db.query(Sale).filter(Sale.id == sale_id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")

    db.delete(sale)
    db.commit()
    return {"message": "Sale deleted"}
