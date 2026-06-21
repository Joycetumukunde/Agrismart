from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime

from ..database import get_db
from ..models import User, DealerOrder, DealerStock, Recommendation, FarmerProfile, DealerProfile
from ..schemas import DealerOrderResponse, DealerStockResponse, DealerStockUpdate, DealerProfileResponse, DealerProfileCreate
from ..dependencies import get_current_user, require_dealer

router = APIRouter(prefix="/api/v1/dealer", tags=["dealer"])

@router.get("/orders", response_model=List[DealerOrderResponse])
def get_dealer_orders(
    current_user: User = Depends(require_dealer),
    db: Session = Depends(get_db)
):
    orders = db.query(DealerOrder).filter(DealerOrder.dealer_id == current_user.id).order_by(DealerOrder.created_at.desc()).all()
    results = []
    for o in orders:
        farmer_profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == o.farmer_id).first()
        farmer_user = db.query(User).filter(User.id == o.farmer_id).first()
        results.append({
            "id": o.id,
            "recommendation_id": o.recommendation_id,
            "farmer_id": o.farmer_id,
            "dealer_id": o.dealer_id,
            "items": o.items,
            "status": o.status,
            "created_at": o.created_at,
            "farmer_name": farmer_profile.full_name if farmer_profile else "Unknown Farmer",
            "farmer_phone": farmer_user.phone if farmer_user else "N/A"
        })
    return results

@router.put("/orders/{order_id}/status", response_model=DealerOrderResponse)
def update_order_status(
    order_id: int,
    status_update: dict,  # {"status": "confirmed" | "fulfilled" | "rejected"}
    current_user: User = Depends(require_dealer),
    db: Session = Depends(get_db)
):
    new_status = status_update.get("status")
    if new_status not in ["pending", "confirmed", "fulfilled", "rejected"]:
        raise HTTPException(status_code=400, detail="Invalid order status")
        
    order = db.query(DealerOrder).filter(
        DealerOrder.id == order_id,
        DealerOrder.dealer_id == current_user.id
    ).first()
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    # Deduct stock if order is fulfilled
    if new_status == "fulfilled" and order.status != "fulfilled":
        items = order.items  # JSON format e.g. {"fertilizer_type": "DAP", "fertilizer_qty": 50, ...}
        
        # Deduct fertilizer
        fert_name = items.get("fertilizer_type")
        fert_qty = items.get("fertilizer_qty_kg")
        if fert_name and fert_qty:
            stock = db.query(DealerStock).filter(
                DealerStock.dealer_id == current_user.id,
                DealerStock.input_name == fert_name
            ).first()
            if stock:
                stock.quantity_available = max(0.0, stock.quantity_available - float(fert_qty))
                
        # Deduct seed
        seed_name = items.get("seed_variety")
        seed_qty = items.get("seed_qty_kg", 25.0)  # default estimate
        if seed_name:
            stock = db.query(DealerStock).filter(
                DealerStock.dealer_id == current_user.id,
                DealerStock.input_name == seed_name
            ).first()
            if stock:
                stock.quantity_available = max(0.0, stock.quantity_available - float(seed_qty))
                
    order.status = new_status
    db.commit()
    db.refresh(order)
    
    farmer_profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == order.farmer_id).first()
    farmer_user = db.query(User).filter(User.id == order.farmer_id).first()
    
    return {
        "id": order.id,
        "recommendation_id": order.recommendation_id,
        "farmer_id": order.farmer_id,
        "dealer_id": order.dealer_id,
        "items": order.items,
        "status": order.status,
        "created_at": order.created_at,
        "farmer_name": farmer_profile.full_name if farmer_profile else "Unknown Farmer",
        "farmer_phone": farmer_user.phone if farmer_user else "N/A"
    }

@router.get("/stock", response_model=List[DealerStockResponse])
def get_stock_levels(
    current_user: User = Depends(require_dealer),
    db: Session = Depends(get_db)
):
    stock = db.query(DealerStock).filter(DealerStock.dealer_id == current_user.id).all()
    return stock

@router.put("/stock", response_model=DealerStockResponse)
def update_stock(
    stock_in: DealerStockUpdate,
    current_user: User = Depends(require_dealer),
    db: Session = Depends(get_db)
):
    stock = db.query(DealerStock).filter(
        DealerStock.dealer_id == current_user.id,
        DealerStock.input_name == stock_in.input_name
    ).first()
    
    if not stock:
        # Create new stock item
        stock = DealerStock(
            dealer_id=current_user.id,
            input_name=stock_in.input_name,
            quantity_available=stock_in.quantity_available,
            unit=stock_in.unit
        )
        db.add(stock)
    else:
        # Update stock quantity
        stock.quantity_available = stock_in.quantity_available
        stock.unit = stock_in.unit
        stock.updated_at = datetime.utcnow()
        
    db.commit()
    db.refresh(stock)
    return stock

@router.get("/profile", response_model=DealerProfileResponse)
def get_dealer_profile(
    current_user: User = Depends(require_dealer),
    db: Session = Depends(get_db)
):
    profile = db.query(DealerProfile).filter(DealerProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Dealer profile not found")
    return profile

@router.put("/profile", response_model=DealerProfileResponse)
def update_dealer_profile(
    profile_in: DealerProfileCreate,
    current_user: User = Depends(require_dealer),
    db: Session = Depends(get_db)
):
    profile = db.query(DealerProfile).filter(DealerProfile.user_id == current_user.id).first()
    if not profile:
        profile = DealerProfile(
            user_id=current_user.id,
            store_name=profile_in.store_name,
            location=profile_in.location,
            contact_phone=profile_in.contact_phone
        )
        db.add(profile)
    else:
        profile.store_name = profile_in.store_name
        profile.location = profile_in.location
        profile.contact_phone = profile_in.contact_phone
        
    db.commit()
    db.refresh(profile)
    return profile
