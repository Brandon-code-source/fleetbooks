from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# SQlite database file will live in this backend folder
DATABASE_URL = "sqlite:///./fleetbooks.db"

# "chech_same_thread" is a SQLite setting needed forFastAPI dev server
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

# A "Session" is a short-lived connection you use to talk to the DB
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# Base is what our models will inherit from (tables start from here)
Base = declarative_base()
