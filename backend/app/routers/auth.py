from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from jose import jwt, JWTError

from ..database import get_db
from ..models import User, FarmerProfile, DealerProfile, OfficerProfile
from ..schemas import UserCreate, UserLogin, Token, UserResponse, PINChange, ForgotPINRequest, ResetPINRequest
from ..dependencies import (
    hash_pin,
    verify_pin,
    normalize_phone,
    create_access_token,
    create_refresh_token,
    SECRET_KEY,
    ALGORITHM,
    ACCESS_TOKEN_EXPIRE_MINUTES,
    get_current_user
)

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

@router.post("/register", response_model=Token)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    # Check if user already exists
    phone = normalize_phone(user_in.phone)
    existing_user = db.query(User).filter(User.phone == phone).first()
    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Phone number already registered"
        )
        
    hashed = hash_pin(user_in.pin)
    
    email = user_in.email
    if email:
        email = email.strip()
        if email == "":
            email = None
            
    if email is not None:
        existing_email = db.query(User).filter(User.email == email).first()
        if existing_email:
            raise HTTPException(
                status_code=400,
                detail="Email already registered"
            )
            
    new_user = User(
        phone=phone,
        email=email,
        hashed_pin=hashed,
        raw_pin=user_in.pin,
        role=user_in.role,
        language=user_in.language
    )
    db.add(new_user)
    db.flush()  # Flush to generate new_user.id without committing yet
    
    full_name = None
    if new_user.role == "dealer" and user_in.store_name:
        profile = DealerProfile(
            user_id=new_user.id,
            store_name=user_in.store_name,
            location=user_in.location or "Unknown Location",
            contact_phone=user_in.contact_phone or new_user.phone
        )
        db.add(profile)
        full_name = user_in.store_name
    elif new_user.role == "officer":
        profile = OfficerProfile(
            user_id=new_user.id,
            full_name=user_in.full_name or "Extension Officer",
            national_id="N/A",
            academic_qualification="N/A",
            professional_registration_number="N/A",
            work_experience_years=0,
            preferred_district=user_in.location or "Musanze",
            preferred_sector="",
            preferred_cell="",
            institutional_affiliation="MINAGRI",
            farmer_group_coverage_coops="N/A",
            input_distribution_role_plan="N/A",
            technical_competency_declaration="N/A",
            monitoring_commitment="N/A",
            status="pending"
        )
        db.add(profile)
        full_name = profile.full_name
        
    db.commit()
    db.refresh(new_user)
        
    # Create tokens
    access_token = create_access_token(data={"sub": new_user.phone, "role": new_user.role})
    refresh_token = create_refresh_token(data={"sub": new_user.phone})
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "role": new_user.role,
        "language": new_user.language,
        "full_name": full_name,
        "email": new_user.email,
        "phone": new_user.phone
    }

@router.post("/login", response_model=Token)
def login(login_data: UserLogin, db: Session = Depends(get_db)):
    phone = normalize_phone(login_data.phone)
    user = db.query(User).filter(User.phone == phone).first()
    if not user or not verify_pin(login_data.pin, user.hashed_pin):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect phone number or PIN",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    if not user.is_active:
        raise HTTPException(status_code=400, detail="User account is suspended")
        
    access_token = create_access_token(data={"sub": user.phone, "role": user.role})
    refresh_token = create_refresh_token(data={"sub": user.phone})
    
    full_name = None
    if user.role == "farmer" and user.profile:
        full_name = user.profile.full_name
    elif user.role == "officer" and user.officer_profile:
        full_name = user.officer_profile.full_name
    elif user.role == "dealer" and user.dealer_profile:
        full_name = user.dealer_profile.store_name
        
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "role": user.role,
        "language": user.language,
        "full_name": full_name,
        "email": user.email,
        "phone": user.phone
    }

class RefreshTokenRequest(UserLogin):
    # Overload refresh token schema using a simple phone field
    phone: str
    pin: str = "0000"  # Dummy pin not used

@router.post("/refresh-token")
def refresh_token(token_in: dict, db: Session = Depends(get_db)):
    ref_token = token_in.get("refresh_token")
    if not ref_token:
        raise HTTPException(status_code=400, detail="Refresh token required")
        
    try:
        payload = jwt.decode(ref_token, SECRET_KEY, algorithms=[ALGORITHM])
        phone: str = payload.get("sub")
        token_type: str = payload.get("type")
        
        if phone is None or token_type != "refresh":
            raise HTTPException(status_code=401, detail="Invalid refresh token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
        
    user = db.query(User).filter(User.phone == phone).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
        
    new_access = create_access_token(data={"sub": user.phone, "role": user.role})
    return {
        "access_token": new_access,
        "token_type": "bearer"
    }

# In-memory store for simulation of OTPs sent via SMS
OTP_STORE = {}

@router.put("/change-pin")
def change_pin(
    request: PINChange,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not verify_pin(request.old_pin, current_user.hashed_pin):
        raise HTTPException(status_code=400, detail="Incorrect current security PIN")
        
    if not request.new_pin or len(request.new_pin) < 4 or len(request.new_pin) > 20:
        raise HTTPException(status_code=400, detail="New password/PIN must be 4 to 20 characters")
        
    current_user.hashed_pin = hash_pin(request.new_pin)
    current_user.raw_pin = request.new_pin
    db.commit()
    return {"detail": "Security PIN updated successfully"}

@router.post("/forgot-pin")
def forgot_pin(request: ForgotPINRequest, db: Session = Depends(get_db)):
    phone = normalize_phone(request.phone)
    user = db.query(User).filter(User.phone == phone).first()
    if not user:
        raise HTTPException(status_code=404, detail="Phone number not registered")
        
    import random
    otp = str(random.randint(100000, 999999))
    OTP_STORE[phone] = otp
    
    print(f"\n==================================================")
    print(f"[SMS GATEWAY] Sent password recovery OTP {otp} to {phone}")
    print(f"==================================================\n")
    
    return {"detail": "Verification message sent successfully", "phone": phone, "otp_mock": otp}

@router.post("/reset-pin")
def reset_pin(request: ResetPINRequest, db: Session = Depends(get_db)):
    phone = normalize_phone(request.phone)
    stored_otp = OTP_STORE.get(phone)
    if not stored_otp or stored_otp != request.otp.strip():
        raise HTTPException(status_code=400, detail="Invalid verification code")
        
    user = db.query(User).filter(User.phone == phone).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if not request.new_pin or len(request.new_pin) < 4 or len(request.new_pin) > 20:
        raise HTTPException(status_code=400, detail="PIN/password must be 4 to 20 characters")
        
    user.hashed_pin = hash_pin(request.new_pin)
    user.raw_pin = request.new_pin
    db.commit()
    
    if phone in OTP_STORE:
        del OTP_STORE[phone]
        
    return {"detail": "Password updated successfully"}
