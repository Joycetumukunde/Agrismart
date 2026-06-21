import os
from dotenv import load_dotenv

# Load local environment variables from .env file if available
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Database and models initialization
from .database import engine, Base
from . import models

# Import all routers
from .routers import auth, farmers, recommend, chat, officer, dealer, admin, weather, market

# Automatically create all database tables on server startup (SQLite/Postgres)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="AgriSmart API",
    description="AI-powered Farm Input Distribution and Decision Support System for Smallholder Farmers in Rwanda.",
    version="1.0.0"
)

# Enable CORS for mobile apps and web admin dashboard
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex="https?://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount all routers under API v1 prefix
app.include_router(auth.router)
app.include_router(farmers.router)
app.include_router(recommend.router)
app.include_router(chat.router)
app.include_router(officer.router)
app.include_router(dealer.router)
app.include_router(admin.router)
app.include_router(weather.router)
app.include_router(market.router)

@app.get("/")
def read_root():
    db_url = os.getenv("DATABASE_URL", "sqlite:///./agrismart.db")
    return {
        "status": "online",
        "service": "AgriSmart Backend API Service",
        "version": "1.0.0",
        "environment": "Development (SQLite fallback active)" if "sqlite" in db_url else "Production (PostgreSQL)"
    }
