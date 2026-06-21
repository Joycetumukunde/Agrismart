from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func

from ..database import get_db
from ..models import User, FarmerProfile, Recommendation, DistrictAssignment, FarmerMeeting, ExtensionAssignment, OfficerProfile
from ..schemas import FarmerProfileCreate, FarmerProfileResponse, RecommendationResponse, FarmerMeetingCreate, FarmerMeetingResponse
from ..dependencies import get_current_user, require_farmer

def resolve_assigned_officer(db: Session, district: str) -> dict:
    district_normalized = district.strip()
    assignment = db.query(DistrictAssignment).filter(
        func.lower(DistrictAssignment.district) == func.lower(district_normalized)
    ).first()
    
    officer = None
    if assignment:
        officer = db.query(User).filter(User.id == assignment.officer_id, User.role == "officer").first()
        
    if not officer:
        # Find if any officer has this district assigned or preferred in their profile
        officer_profile = db.query(OfficerProfile).filter(
            (func.lower(OfficerProfile.assigned_district) == func.lower(district_normalized)) |
            (func.lower(OfficerProfile.preferred_district) == func.lower(district_normalized))
        ).first()
        
        if officer_profile:
            officer = db.query(User).filter(User.id == officer_profile.user_id, User.role == "officer").first()
            
        if not officer:
            # Fallback to the first active extension officer in the database
            officer = db.query(User).filter(User.role == "officer", User.is_active == True).first()
            
        if officer:
            # Create/update DistrictAssignment
            from .market import RWANDA_DISTRICTS
            matched_district = next((d for d in RWANDA_DISTRICTS if d.lower() == district_normalized.lower()), district_normalized)
            if not assignment:
                assignment = DistrictAssignment(district=matched_district, officer_id=officer.id)
                db.add(assignment)
            else:
                assignment.officer_id = officer.id
            db.commit()
            
    if officer:
        off_profile = officer.officer_profile
        name = off_profile.full_name if off_profile else "Field Officer"
        return {
            "id": officer.id,
            "phone": officer.phone,
            "email": officer.email,
            "name": name
        }
    return None

router = APIRouter(prefix="/api/v1/farmers", tags=["farmers"])

@router.get("/profile", response_model=FarmerProfileResponse)
def get_farmer_profile(
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(
            status_code=404,
            detail="Farmer profile not found. Please complete profile setup."
        )
    
    assigned_officer = resolve_assigned_officer(db, profile.district)

    return {
        "id": profile.id,
        "user_id": profile.user_id,
        "full_name": profile.full_name,
        "district": profile.district,
        "sector": profile.sector,
        "cell": profile.cell,
        "land_size_ha": profile.land_size_ha,
        "soil_type": profile.soil_type,
        "primary_crop": profile.primary_crop,
        "crop_season_a": profile.crop_season_a,
        "crop_season_b": profile.crop_season_b,
        "crop_season_c": profile.crop_season_c,
        "farming_experience_years": profile.farming_experience_years,
        "nearest_dealer_id": profile.nearest_dealer_id,
        "assigned_officer": assigned_officer
    }

@router.put("/profile", response_model=FarmerProfileResponse)
def update_farmer_profile(
    profile_data: FarmerProfileCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Verify nearest dealer if specified
    if profile_data.nearest_dealer_id:
        dealer = db.query(User).filter(User.id == profile_data.nearest_dealer_id, User.role == "dealer").first()
        if not dealer:
            raise HTTPException(
                status_code=400,
                detail=f"Agro-dealer with ID {profile_data.nearest_dealer_id} does not exist"
            )
            
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    
    nearest_dealer_id = profile_data.nearest_dealer_id
    if not nearest_dealer_id:
        from .market import get_dealer_profile
        dealers = db.query(User).filter(User.role == "dealer").all()
        for d in dealers:
            prof = get_dealer_profile(d)
            if prof["district"].lower() == profile_data.district.lower():
                nearest_dealer_id = d.id
                break
                
    if not profile:
        # Create a new profile
        profile = FarmerProfile(
            user_id=current_user.id,
            full_name=profile_data.full_name,
            district=profile_data.district,
            sector=profile_data.sector,
            cell=profile_data.cell,
            land_size_ha=profile_data.land_size_ha,
            soil_type=profile_data.soil_type,
            primary_crop=profile_data.primary_crop,
            crop_season_a=profile_data.crop_season_a,
            crop_season_b=profile_data.crop_season_b,
            crop_season_c=profile_data.crop_season_c,
            farming_experience_years=profile_data.farming_experience_years,
            nearest_dealer_id=nearest_dealer_id
        )
        db.add(profile)
    else:
        # Update existing profile
        profile.full_name = profile_data.full_name
        profile.district = profile_data.district
        profile.sector = profile_data.sector
        profile.cell = profile_data.cell
        profile.land_size_ha = profile_data.land_size_ha
        profile.soil_type = profile_data.soil_type
        profile.primary_crop = profile_data.primary_crop
        profile.crop_season_a = profile_data.crop_season_a
        profile.crop_season_b = profile_data.crop_season_b
        profile.crop_season_c = profile_data.crop_season_c
        profile.farming_experience_years = profile_data.farming_experience_years
        profile.nearest_dealer_id = nearest_dealer_id
        
    db.commit()
    db.refresh(profile)
    
    assigned_officer = resolve_assigned_officer(db, profile.district)

    return {
        "id": profile.id,
        "user_id": profile.user_id,
        "full_name": profile.full_name,
        "district": profile.district,
        "sector": profile.sector,
        "cell": profile.cell,
        "land_size_ha": profile.land_size_ha,
        "soil_type": profile.soil_type,
        "primary_crop": profile.primary_crop,
        "crop_season_a": profile.crop_season_a,
        "crop_season_b": profile.crop_season_b,
        "crop_season_c": profile.crop_season_c,
        "farming_experience_years": profile.farming_experience_years,
        "nearest_dealer_id": profile.nearest_dealer_id,
        "assigned_officer": assigned_officer
    }

@router.get("/recommendations", response_model=List[RecommendationResponse])
def get_recommendations_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Ensure role is farmer or officer/admin checking this farmer
    # For a farmer, return only their recommendations
    if current_user.role == "farmer":
        recs = db.query(Recommendation).filter(Recommendation.farmer_id == current_user.id).order_by(Recommendation.created_at.desc()).all()
    else:
        recs = db.query(Recommendation).order_by(Recommendation.created_at.desc()).all()
    return recs

@router.post("/recommendations", response_model=RecommendationResponse)
def save_recommendation(
    rec_data: RecommendationResponse,  # Can receive the completed recommendation payload from mobile client
    current_user: User = Depends(require_farmer),
    db: Session = Depends(get_db)
):
    new_rec = Recommendation(
        farmer_id=current_user.id,
        crop_type=rec_data.crop_type,
        season=rec_data.season,
        soil_condition=rec_data.soil_condition,
        budget_rwf=rec_data.budget_rwf,
        budget_seasons=rec_data.budget_seasons,
        land_size_ha=rec_data.land_size_ha,
        fertilizer_type=rec_data.fertilizer_type,
        fertilizer_qty_kg_ha=rec_data.fertilizer_qty_kg_ha,
        seed_variety=rec_data.seed_variety,
        pesticide_needed=rec_data.pesticide_needed,
        pesticide_type=rec_data.pesticide_type,
        confidence_score=rec_data.confidence_score
    )
    db.add(new_rec)
    db.commit()
    db.refresh(new_rec)
    return new_rec

@router.post("/meetings", response_model=FarmerMeetingResponse)
def request_meeting(
    meeting_in: FarmerMeetingCreate,
    current_user: User = Depends(require_farmer),
    db: Session = Depends(get_db)
):
    # Find assignment
    # 1. ExtensionAssignment
    assignment = db.query(ExtensionAssignment).filter(ExtensionAssignment.farmer_id == current_user.id).first()
    officer_id = None
    if assignment:
        officer_id = assignment.officer_id
    else:
        # 2. Check farmer profile district
        profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
        if profile:
            dist_assign = db.query(DistrictAssignment).filter(DistrictAssignment.district == profile.district).first()
            if dist_assign:
                officer_id = dist_assign.officer_id
            else:
                # 3. Check approved OfficerProfile assigned district
                off_profile = db.query(OfficerProfile).filter(
                    OfficerProfile.assigned_district == profile.district,
                    OfficerProfile.status == "approved"
                ).first()
                if off_profile:
                    officer_id = off_profile.user_id
                    
    if not officer_id:
        raise HTTPException(
            status_code=400,
            detail="No Field Officer is currently assigned to your district or account. Please contact support."
        )
        
    meeting = FarmerMeeting(
        officer_id=officer_id,
        farmer_id=current_user.id,
        meeting_at=meeting_in.meeting_at,
        purpose=meeting_in.purpose,
        status="pending"
    )
    db.add(meeting)
    db.commit()
    db.refresh(meeting)
    return meeting

@router.get("/meetings", response_model=List[FarmerMeetingResponse])
def get_farmer_meetings(
    current_user: User = Depends(require_farmer),
    db: Session = Depends(get_db)
):
    meetings = db.query(FarmerMeeting).filter(
        FarmerMeeting.farmer_id == current_user.id
    ).order_by(FarmerMeeting.meeting_at.desc()).all()
    return meetings
