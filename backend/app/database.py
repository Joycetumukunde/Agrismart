import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# Load environment variables (fallback to local SQLite if not configured)
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./agrismart.db")

# If SQLite, configure it to support multi-threaded connections for FastAPI
if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        DATABASE_URL, connect_args={"check_same_thread": False}
    )
else:
    engine = create_engine(DATABASE_URL)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    """Dependency to retrieve database session and close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
