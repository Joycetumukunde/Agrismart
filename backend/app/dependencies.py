import os
from datetime import datetime, timedelta
from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from .database import get_db
from .models import User

# Configuration
SECRET_KEY = os.getenv("SECRET_KEY", "agrismart_super_secret_key_for_jwt_2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60
REFRESH_TOKEN_EXPIRE_DAYS = 30

import hashlib

# PIN / Password hashing using native hashlib with salt
SALT = "agrismart_secure_salt_2026_rwanda"
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

def normalize_phone(phone: str) -> str:
    """Normalizes phone numbers to +2507xxxxxxx format."""
    cleaned = phone.strip().replace(" ", "").replace("-", "").replace("(", "").replace(")", "")
    if cleaned.startswith("07"):
        return "+250" + cleaned[1:]
    elif cleaned.startswith("7"):
        return "+250" + cleaned
    elif cleaned.startswith("2507"):
        return "+" + cleaned
    return cleaned

def hash_pin(pin: str) -> str:
    """Hashes a numeric PIN securely using SHA-256 with a salt."""
    salted_pin = f"{SALT}{pin}"
    return hashlib.sha256(salted_pin.encode()).hexdigest()

def verify_pin(plain_pin: str, hashed_pin: str) -> bool:
    """Verifies a plain text PIN against its hashed version."""
    return hash_pin(plain_pin) == hashed_pin


# Token creation
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def create_refresh_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

# Dependencies
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        phone: str = payload.get("sub")
        token_type: str = payload.get("type")
        
        if phone is None or token_type != "access":
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    user = db.query(User).filter(User.phone == phone).first()
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return user

def require_role(allowed_roles: list):
    """Factory to create role-checking dependencies."""
    def dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Action forbidden for role: {current_user.role}. Requires one of: {allowed_roles}"
            )
        return current_user
    return dependency

# Specialized role dependencies
require_farmer = require_role(["farmer"])
require_officer = require_role(["officer"])
require_dealer = require_role(["dealer"])
require_admin = require_role(["admin"])
require_staff = require_role(["admin", "officer"])  # Officers and admins can view profile data
