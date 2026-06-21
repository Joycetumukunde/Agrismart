import os
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime

from ..database import get_db
from ..models import (
    User, FarmerProfile, OfficerProfile, Recommendation, ChatSession,
    FlaggedIssue, MLModelVersion, DistrictAssignment, DealerProfile,
    FarmerMeeting, ExtensionAssignment, FieldNote, DealerOrder, DealerStock
)
from ..schemas import (
    UserCreate, UserResponse, FlaggedIssueResponse, MLModelVersionResponse, SystemAnalytics,
    UserUpdateAdmin, UserResponseAdmin, DistrictAssignmentCreate, DistrictAssignmentResponse, RecommendationAdminResponse,
    OfficerProfileResponse, FarmerProfileResponse
)
from ..dependencies import get_current_user, require_admin, hash_pin, normalize_phone

# Import model training pipeline directly
from ml.train_model import train_pipeline, MODELS_DIR

router = APIRouter(prefix="/api/v1/admin", tags=["admin"])

@router.get("/users", response_model=list[UserResponseAdmin])
def get_all_users(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    users = db.query(User).all()
    results = []
    for u in users:
        full_name = None
        location = None
        contact_phone = None
        experience = None
        qualification = None
        certificate_name = None
        if u.role == "farmer" and u.profile:
            full_name = u.profile.full_name
            location = u.profile.district
        elif u.role == "officer" and u.officer_profile:
            full_name = u.officer_profile.full_name
            location = u.officer_profile.preferred_district
            experience = u.officer_profile.work_experience_years
            qualification = u.officer_profile.academic_qualification
            certificate_name = u.officer_profile.certificate_name
        elif u.role == "dealer" and u.dealer_profile:
            full_name = u.dealer_profile.store_name
            location = u.dealer_profile.location
            contact_phone = u.dealer_profile.contact_phone
            
        results.append({
            "id": u.id,
            "phone": u.phone,
            "email": u.email,
            "role": u.role,
            "language": u.language,
            "created_at": u.created_at,
            "is_active": u.is_active,
            "full_name": full_name,
            "pin": u.raw_pin or "1234",
            "location": location,
            "contact_phone": contact_phone,
            "experience": experience,
            "qualification": qualification,
            "certificate_name": certificate_name
        })
    return results

@router.post("/users", response_model=UserResponse)
def create_staff_user(
    user_in: UserCreate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    # Verify phone unique
    phone = normalize_phone(user_in.phone)
    existing = db.query(User).filter(User.phone == phone).first()
    if existing:
        raise HTTPException(status_code=400, detail="Phone already registered")
        
    hashed = hash_pin(user_in.pin)
    
    email = user_in.email
    if email:
        email = email.strip()
        if email == "":
            email = None
            
    if email is not None:
        existing_email = db.query(User).filter(User.email == email).first()
        if existing_email:
            raise HTTPException(status_code=400, detail="Email already registered")
            
    new_user = User(
        phone=phone,
        email=email,
        hashed_pin=hashed,
        raw_pin=user_in.pin,
        role=user_in.role,
        language=user_in.language
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    if new_user.role == "dealer":
        profile = DealerProfile(
            user_id=new_user.id,
            store_name=user_in.store_name or user_in.full_name or "Agro-Dealer Store",
            location=user_in.location or "Musanze",
            contact_phone=user_in.contact_phone or new_user.phone
        )
        db.add(profile)
        db.commit()
        db.refresh(new_user)
    elif new_user.role == "farmer":
        profile = FarmerProfile(
            user_id=new_user.id,
            full_name=user_in.full_name or "Farmer User",
            district=user_in.location or "Musanze",
            sector="",
            cell="",
            land_size_ha=0.0,
            soil_type="Unknown",
            primary_crop="Unknown",
            farming_experience_years=0,
            is_approved=True
        )
        db.add(profile)
        db.commit()
        db.refresh(new_user)
    elif new_user.role == "officer":
        profile = OfficerProfile(
            user_id=new_user.id,
            full_name=user_in.full_name or "Officer User",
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
            status="approved",
            assigned_district=user_in.location or "Musanze",
            certificate_name=user_in.certificate_name
        )
        db.add(profile)
        db.commit()
        db.refresh(new_user)
        
    return new_user

@router.delete("/users/{user_id}")
def suspend_user(
    user_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Check if target user is the main admin
    if user.phone == "+250780000006" or user.email == "admin@agrismart.rw":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. The main administrator account cannot be deleted."
        )
        
    if user.role == "admin":
        if current_user.phone != "+250780000006" and current_user.email != "admin@agrismart.rw":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. Only the main administrator account can delete other admins."
            )
        
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
        
    # Delete related profiles
    db.query(FarmerProfile).filter(FarmerProfile.user_id == user_id).delete(synchronize_session=False)
    db.query(OfficerProfile).filter(OfficerProfile.user_id == user_id).delete(synchronize_session=False)
    db.query(DealerProfile).filter(DealerProfile.user_id == user_id).delete(synchronize_session=False)
    
    # Delete meetings
    db.query(FarmerMeeting).filter((FarmerMeeting.officer_id == user_id) | (FarmerMeeting.farmer_id == user_id)).delete(synchronize_session=False)
    
    # Delete assignments
    db.query(ExtensionAssignment).filter((ExtensionAssignment.officer_id == user_id) | (ExtensionAssignment.farmer_id == user_id)).delete(synchronize_session=False)
    db.query(DistrictAssignment).filter(DistrictAssignment.officer_id == user_id).delete(synchronize_session=False)
    
    # Delete notes and issues
    db.query(FieldNote).filter((FieldNote.officer_id == user_id) | (FieldNote.farmer_id == user_id)).delete(synchronize_session=False)
    db.query(FlaggedIssue).filter((FlaggedIssue.officer_id == user_id) | (FlaggedIssue.farmer_id == user_id)).delete(synchronize_session=False)
    
    # Delete recommendations
    db.query(Recommendation).filter(Recommendation.farmer_id == user_id).delete(synchronize_session=False)
    
    # Delete chats
    db.query(ChatSession).filter(ChatSession.farmer_id == user_id).delete(synchronize_session=False)
    
    # Delete orders and stock
    db.query(DealerOrder).filter((DealerOrder.farmer_id == user_id) | (DealerOrder.dealer_id == user_id)).delete(synchronize_session=False)
    db.query(DealerStock).filter(DealerStock.dealer_id == user_id).delete(synchronize_session=False)
    
    # Finally, delete the user
    db.delete(user)
    db.commit()
    return {"detail": f"User {user.phone} deleted successfully"}

@router.post("/dataset/upload")
def upload_dataset(
    file: UploadFile = File(...),
    current_user: User = Depends(require_admin)
):
    # Saves uploaded training CSV dataset
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="File must be a CSV")
        
    save_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "ml",
        "dataset",
        "rwanda_agro_dataset.csv"
    )
    
    try:
        with open(save_path, "wb") as f:
            f.write(file.file.read())
        return {"detail": f"Successfully uploaded dataset and saved to {save_path}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to write file: {e}")

@router.post("/retrain", response_model=MLModelVersionResponse)
def trigger_retraining(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    try:
        # 1. Trigger the scikit-learn training pipeline in-process
        train_pipeline()
        
        # Load accuracy metrics by reading serialized joblib package
        import joblib
        model_path = os.path.join(MODELS_DIR, "agrismart_model.pkl")
        package = joblib.load(model_path)
        metrics = package["metrics"]
        
        # Calculate overall scores
        avg_acc = sum([m["accuracy"] for m in metrics.values()]) / len(metrics)
        avg_f1 = sum([m["f1_score"] for m in metrics.values()]) / len(metrics)
        
        # 2. Deactivate previous active versions
        db.query(MLModelVersion).update({MLModelVersion.is_active: False})
        
        # 3. Save new version to database
        ver_tag = f"v_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"
        new_version = MLModelVersion(
            version_tag=ver_tag,
            accuracy=round(avg_acc, 4),
            f1_score=round(avg_f1, 4),
            is_active=True
        )
        db.add(new_version)
        db.commit()
        db.refresh(new_version)
        return new_version
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Model retraining failed: {str(e)}"
        )

@router.get("/analytics", response_model=SystemAnalytics)
def get_system_analytics(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    # User tallies
    farmers = db.query(User).filter(User.role == "farmer", User.is_active == True).count()
    officers = db.query(User).filter(User.role == "officer", User.is_active == True).count()
    dealers = db.query(User).filter(User.role == "dealer", User.is_active == True).count()
    
    # Activity tallies
    recommendations = db.query(Recommendation).count()
    chat_sessions = db.query(ChatSession).count()
    
    # Flagged issue tallies
    open_issues = db.query(FlaggedIssue).filter(FlaggedIssue.status == "open").count()
    resolved_issues = db.query(FlaggedIssue).filter(FlaggedIssue.status == "resolved").count()
    
    # Geographic coverage
    geo_query = db.query(
        FarmerProfile.district, func.count(FarmerProfile.id)
    ).group_by(FarmerProfile.district).all()
    geo_map = {district: count for district, count in geo_query}
    
    return {
        "active_farmers": farmers,
        "active_officers": officers,
        "active_dealers": dealers,
        "recommendations_issued": recommendations,
        "chatbot_sessions": chat_sessions,
        "geographic_coverage": geo_map,
        "flagged_issues_open": open_issues,
        "flagged_issues_resolved": resolved_issues
    }

def map_flagged_issue_response(db: Session, issue: FlaggedIssue):
    officer = db.query(User).filter(User.id == issue.officer_id).first()
    officer_name = officer.officer_profile.full_name if (officer and officer.officer_profile) else (officer.phone if officer else "Unknown Officer")
    
    farmer = db.query(User).filter(User.id == issue.farmer_id).first()
    farmer_name = farmer.profile.full_name if (farmer and farmer.profile) else (farmer.phone if farmer else "Unknown Farmer")
    
    resolved_by_name = None
    if issue.resolved_by_id:
        resolver = db.query(User).filter(User.id == issue.resolved_by_id).first()
        if resolver:
            if resolver.role == "admin":
                resolved_by_name = resolver.email or resolver.phone or "Administrator"
            elif resolver.role == "officer" and resolver.officer_profile:
                resolved_by_name = f"{resolver.officer_profile.full_name} (Officer)"
            else:
                resolved_by_name = f"{resolver.phone} ({resolver.role})"
        else:
            resolved_by_name = "Unknown Resolver"
            
    return {
        "id": issue.id,
        "officer_id": issue.officer_id,
        "farmer_id": issue.farmer_id,
        "category": issue.category,
        "description": issue.description,
        "status": issue.status,
        "resolved_at": issue.resolved_at,
        "admin_note": issue.admin_note,
        "resolved_by_id": issue.resolved_by_id,
        "resolved_by_role": issue.resolved_by_role,
        "resolved_by_name": resolved_by_name,
        "officer_name": officer_name,
        "farmer_name": farmer_name
    }

@router.get("/flagged-issues", response_model=list[FlaggedIssueResponse])
def get_flagged_issues(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    issues = db.query(FlaggedIssue).order_by(FlaggedIssue.status.asc(), FlaggedIssue.id.desc()).all()
    return [map_flagged_issue_response(db, issue) for issue in issues]

@router.put("/flagged-issues/{issue_id}/resolve", response_model=FlaggedIssueResponse)
def resolve_flagged_issue(
    issue_id: int,
    resolution: dict,  # {"admin_note": "..."}
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    issue = db.query(FlaggedIssue).filter(FlaggedIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")
        
    issue.status = "resolved"
    issue.resolved_at = datetime.utcnow()
    issue.resolved_by_id = current_user.id
    issue.resolved_by_role = "admin"
    issue.admin_note = resolution.get("admin_note", "Resolved by Administrator.")
    db.commit()
    db.refresh(issue)
    return map_flagged_issue_response(db, issue)

@router.put("/users/{user_id}", response_model=UserResponseAdmin)
def update_user_profile(
    user_id: int,
    user_data: UserUpdateAdmin,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if user_data.phone is not None:
        phone = normalize_phone(user_data.phone)
        if phone != user.phone:
            existing = db.query(User).filter(User.phone == phone).first()
            if existing:
                raise HTTPException(status_code=400, detail="Phone number already registered")
        user.phone = phone
        
    if "email" in user_data.model_fields_set:
        email = user_data.email
        if email is not None:
            email = email.strip()
            if email == "":
                email = None
                
        if email is not None and email != user.email:
            existing = db.query(User).filter(User.email == email).first()
            if existing:
                raise HTTPException(status_code=400, detail="Email already registered")
        user.email = email
        
    if user_data.role is not None:
        user.role = user_data.role
        
    if user_data.is_active is not None:
        user.is_active = user_data.is_active
        
    if user_data.pin is not None and user_data.pin != "":
        user.hashed_pin = hash_pin(user_data.pin)
        user.raw_pin = user_data.pin
        
    # Update associated role-specific profiles
    if user.role == "farmer":
        profile = user.profile
        if not profile:
            profile = FarmerProfile(
                user_id=user.id,
                full_name="Farmer User",
                district="Musanze",
                land_size_ha=0.0,
                soil_type="Unknown",
                primary_crop="Unknown",
                farming_experience_years=0,
                is_approved=True
            )
            db.add(profile)
            db.flush()
        if user_data.full_name is not None:
            profile.full_name = user_data.full_name
        if user_data.location is not None:
            profile.district = user_data.location
        if user_data.experience is not None:
            profile.farming_experience_years = user_data.experience
        if user_data.primary_crop is not None:
            profile.primary_crop = user_data.primary_crop
        if user_data.land_size_ha is not None:
            profile.land_size_ha = user_data.land_size_ha

    elif user.role == "officer":
        profile = user.officer_profile
        if not profile:
            profile = OfficerProfile(
                user_id=user.id,
                full_name="Officer User",
                national_id="N/A",
                academic_qualification="N/A",
                professional_registration_number="N/A",
                work_experience_years=0,
                preferred_district="Musanze",
                institutional_affiliation="MINAGRI",
                farmer_group_coverage_coops="N/A",
                input_distribution_role_plan="N/A",
                technical_competency_declaration="N/A",
                monitoring_commitment="N/A",
                status="approved"
            )
            db.add(profile)
            db.flush()
        if user_data.full_name is not None:
            profile.full_name = user_data.full_name
        if user_data.location is not None:
            profile.preferred_district = user_data.location
        if user_data.experience is not None:
            profile.work_experience_years = user_data.experience
        if user_data.qualification is not None:
            profile.academic_qualification = user_data.qualification

    elif user.role == "dealer":
        profile = user.dealer_profile
        if not profile:
            profile = DealerProfile(
                user_id=user.id,
                store_name="Agro-Dealer Store",
                location="Musanze",
                contact_phone=user.phone
            )
            db.add(profile)
            db.flush()
        if user_data.full_name is not None:
            profile.store_name = user_data.full_name
        if user_data.location is not None:
            profile.location = user_data.location
        if user_data.contact_phone is not None:
            profile.contact_phone = user_data.contact_phone

    db.commit()
    db.refresh(user)
    
    full_name = None
    location = None
    contact_phone = None
    experience = None
    qualification = None
    certificate_name = None
    
    if user.role == "farmer" and user.profile:
        full_name = user.profile.full_name
        location = user.profile.district
        experience = user.profile.farming_experience_years
    elif user.role == "officer" and user.officer_profile:
        full_name = user.officer_profile.full_name
        location = user.officer_profile.preferred_district
        experience = user.officer_profile.work_experience_years
        qualification = user.officer_profile.academic_qualification
        certificate_name = user.officer_profile.certificate_name
    elif user.role == "dealer" and user.dealer_profile:
        full_name = user.dealer_profile.store_name
        location = user.dealer_profile.location
        contact_phone = user.dealer_profile.contact_phone
        
    return {
        "id": user.id,
        "phone": user.phone,
        "email": user.email,
        "role": user.role,
        "language": user.language,
        "created_at": user.created_at,
        "is_active": user.is_active,
        "full_name": full_name,
        "pin": user.raw_pin or "1234",
        "location": location,
        "contact_phone": contact_phone,
        "experience": experience,
        "qualification": qualification,
        "certificate_name": certificate_name
    }

@router.get("/farmers", response_model=list[FarmerProfileResponse])
def get_all_farmers(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    from .farmers import resolve_assigned_officer
    profiles = db.query(FarmerProfile).all()
    results = []
    for p in profiles:
        assigned_officer = resolve_assigned_officer(db, p.district)
        results.append({
            "id": p.id,
            "user_id": p.user_id,
            "full_name": p.full_name,
            "district": p.district,
            "sector": p.sector,
            "cell": p.cell,
            "land_size_ha": p.land_size_ha,
            "soil_type": p.soil_type,
            "primary_crop": p.primary_crop,
            "farming_experience_years": p.farming_experience_years,
            "nearest_dealer_id": p.nearest_dealer_id,
            "assigned_officer": assigned_officer
        })
    return results

@router.get("/recommendations", response_model=list[RecommendationAdminResponse])
def get_all_recommendations(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    recs = db.query(Recommendation).order_by(Recommendation.created_at.desc()).all()
    results = []
    for r in recs:
        farmer = db.query(User).filter(User.id == r.farmer_id).first()
        farmer_phone = farmer.phone if farmer else None
        farmer_name = farmer.profile.full_name if farmer and farmer.profile else None
        
        results.append({
            "id": r.id,
            "farmer_id": r.farmer_id,
            "crop_type": r.crop_type,
            "season": r.season,
            "soil_condition": r.soil_condition,
            "budget_rwf": r.budget_rwf,
            "budget_seasons": r.budget_seasons,
            "land_size_ha": r.land_size_ha,
            "fertilizer_type": r.fertilizer_type,
            "fertilizer_qty_kg_ha": r.fertilizer_qty_kg_ha,
            "seed_variety": r.seed_variety,
            "pesticide_needed": r.pesticide_needed,
            "pesticide_type": r.pesticide_type,
            "confidence_score": r.confidence_score,
            "created_at": r.created_at,
            "farmer_phone": farmer_phone,
            "farmer_name": farmer_name
        })
    return results

@router.get("/districts/assignments", response_model=list[DistrictAssignmentResponse])
def get_district_assignments(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    assignments = db.query(DistrictAssignment).all()
    results = []
    for a in assignments:
        officer = db.query(User).filter(User.id == a.officer_id).first()
        officer_data = None
        if officer:
            op = officer.officer_profile
            officer_data = {
                "id": officer.id,
                "phone": officer.phone,
                "email": officer.email,
                "name": op.full_name if op else None,
                "experience": op.work_experience_years if op else None,
                "qualification": op.academic_qualification if op else None,
                "focus": op.technical_competency_declaration if op else None,
                "programs": op.farmer_group_coverage_coops if op else None,
                "pin": "1234"
            }
        results.append({
            "district": a.district,
            "officer_id": a.officer_id,
            "assigned_at": a.assigned_at,
            "officer": officer_data
        })
    return results

@router.post("/districts/assignments", response_model=DistrictAssignmentResponse)
def assign_district_officer(
    assignment_data: DistrictAssignmentCreate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    officer = db.query(User).filter(User.id == assignment_data.officer_id, User.role == "officer").first()
    if not officer:
        raise HTTPException(status_code=400, detail="User is not an active extension officer")
        
    assignment = db.query(DistrictAssignment).filter(DistrictAssignment.district == assignment_data.district).first()
    if not assignment:
        assignment = DistrictAssignment(
            district=assignment_data.district,
            officer_id=assignment_data.officer_id
        )
        db.add(assignment)
    else:
        assignment.officer_id = assignment_data.officer_id
        assignment.assigned_at = datetime.utcnow()
        
    db.commit()
    db.refresh(assignment)
    
    op = officer.officer_profile
    return {
        "district": assignment.district,
        "officer_id": assignment.officer_id,
        "assigned_at": assignment.assigned_at,
        "officer": {
            "id": officer.id,
            "phone": officer.phone,
            "email": officer.email,
            "name": op.full_name if op else None,
            "experience": op.work_experience_years if op else None,
            "qualification": op.academic_qualification if op else None,
            "focus": op.technical_competency_declaration if op else None,
            "programs": op.farmer_group_coverage_coops if op else None,
            "pin": "1234"
        }
    }

@router.get("/officer-requests", response_model=list[OfficerProfileResponse])
def get_officer_requests(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    profiles = db.query(OfficerProfile).all()
    return profiles

@router.post("/officer-requests/{officer_id}/assign")
def assign_officer_request(
    officer_id: int,
    assignment: dict,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    profile = db.query(OfficerProfile).filter(OfficerProfile.user_id == officer_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Officer profile not found")
        
    district = assignment.get("district", profile.preferred_district)
    sector = assignment.get("sector", profile.preferred_sector)
    cell = assignment.get("cell", profile.preferred_cell)
    
    profile.assigned_district = district
    profile.assigned_sector = sector
    profile.assigned_cell = cell
    profile.status = "approved"
    
    # Also update or insert in DistrictAssignment
    dist_assignment = db.query(DistrictAssignment).filter(DistrictAssignment.district == district).first()
    if not dist_assignment:
        dist_assignment = DistrictAssignment(
            district=district,
            officer_id=officer_id
        )
        db.add(dist_assignment)
    else:
        dist_assignment.officer_id = officer_id
        dist_assignment.assigned_at = datetime.utcnow()
        
    db.commit()
    db.refresh(profile)
    return {"status": "success", "detail": f"Officer {profile.full_name} assigned to {district} ({sector}, {cell}) successfully."}

