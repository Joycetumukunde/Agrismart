from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime

from ..database import get_db
from ..models import User, FarmerProfile, OfficerProfile, FarmerMeeting, Recommendation, FieldNote, FlaggedIssue, ExtensionAssignment, DistrictAssignment
from ..schemas import (
    FarmerProfileResponse, FieldNoteCreate, FieldNoteResponse, ValidateRecommendation, FlaggedIssueResponse,
    OfficerProfileCreate, OfficerProfileResponse, FarmerMeetingCreate, FarmerMeetingResponse, FarmerMeetingUpdate,
    FlaggedIssueCreate
)
from ..dependencies import get_current_user, require_officer

router = APIRouter(prefix="/api/v1/officer", tags=["officer"])

@router.get("/farmers", response_model=List[FarmerProfileResponse])
def get_assigned_farmers(
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    # Fetch districts assigned to this officer
    districts = db.query(DistrictAssignment.district).filter(DistrictAssignment.officer_id == current_user.id).all()
    district_names = [d[0] for d in districts]
    
    # Check OfficerProfile assigned district
    if current_user.officer_profile and current_user.officer_profile.status == "approved" and current_user.officer_profile.assigned_district:
        district_names.append(current_user.officer_profile.assigned_district)
        
    # Also support individual assignments from ExtensionAssignment table
    individual_assignments = db.query(ExtensionAssignment).filter(ExtensionAssignment.officer_id == current_user.id).all()
    individual_farmer_ids = [a.farmer_id for a in individual_assignments]
    
    # Query profiles that match either the district or the individual assignment
    profiles = db.query(FarmerProfile).filter(
        (FarmerProfile.district.in_(district_names)) | 
        (FarmerProfile.user_id.in_(individual_farmer_ids))
    ).all()
    
    results = []
    for p in profiles:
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
            "is_approved": p.is_approved,
            "assigned_officer": {
                "id": current_user.id,
                "phone": current_user.phone,
                "email": current_user.email,
                "name": current_user.officer_profile.full_name if current_user.officer_profile else "Field Officer"
            }
        })
    return results

def check_farmer_assignment(db: Session, officer_id: int, farmer_id: int) -> FarmerProfile:
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == farmer_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Farmer profile not found")
        
    district_assigned = db.query(DistrictAssignment).filter(
        DistrictAssignment.officer_id == officer_id,
        DistrictAssignment.district == profile.district
    ).first()
    if district_assigned:
        return profile
        
    # Check OfficerProfile assigned district
    officer = db.query(User).filter(User.id == officer_id).first()
    if officer and officer.officer_profile and officer.officer_profile.status == "approved" and officer.officer_profile.assigned_district == profile.district:
        return profile

    individually_assigned = db.query(ExtensionAssignment).filter(
        ExtensionAssignment.officer_id == officer_id,
        ExtensionAssignment.farmer_id == farmer_id
    ).first()
    if individually_assigned:
        return profile
        
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access Denied. This farmer is not assigned to your district or profile."
    )

@router.get("/farmers/{farmer_id}", response_model=FarmerProfileResponse)
def get_farmer_detail(
    farmer_id: int,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    profile = check_farmer_assignment(db, current_user.id, farmer_id)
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
        "farming_experience_years": profile.farming_experience_years,
        "nearest_dealer_id": profile.nearest_dealer_id,
        "assigned_officer": {
            "id": current_user.id,
            "phone": current_user.phone,
            "email": current_user.email,
            "name": current_user.officer_profile.full_name if current_user.officer_profile else "Field Officer"
        }
    }

@router.get("/farmers/{farmer_id}/recommendations")
def get_farmer_recommendations(
    farmer_id: int,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    check_farmer_assignment(db, current_user.id, farmer_id)
    recs = db.query(Recommendation).filter(Recommendation.farmer_id == farmer_id).order_by(Recommendation.created_at.desc()).all()
    return recs

@router.post("/farmers/{farmer_id}/notes", response_model=FieldNoteResponse)
def create_field_note(
    farmer_id: int,
    note_in: FieldNoteCreate,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    check_farmer_assignment(db, current_user.id, farmer_id)
    note = FieldNote(
        officer_id=current_user.id,
        farmer_id=farmer_id,
        note_text=note_in.note_text
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note

@router.get("/farmers/{farmer_id}/notes", response_model=List[FieldNoteResponse])
def get_field_notes(
    farmer_id: int,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    check_farmer_assignment(db, current_user.id, farmer_id)
    notes = db.query(FieldNote).filter(FieldNote.farmer_id == farmer_id).order_by(FieldNote.created_at.desc()).all()
    return notes

@router.post("/recommendations/{recommendation_id}/validate")
def validate_recommendation(
    recommendation_id: int,
    validation: ValidateRecommendation,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    rec = db.query(Recommendation).filter(Recommendation.id == recommendation_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")
        
    check_farmer_assignment(db, current_user.id, rec.farmer_id)
        
    if validation.status == "needs_review":
        issue = FlaggedIssue(
            officer_id=current_user.id,
            farmer_id=rec.farmer_id,
            category="Recommendation Flagged",
            description=validation.note or f"Officer marked recommendation #{recommendation_id} as needing review."
        )
        db.add(issue)
        db.commit()
        return {"status": "flagged", "detail": "Recommendation flagged. Admin has been notified."}
        
    note = FieldNote(
        officer_id=current_user.id,
        farmer_id=rec.farmer_id,
        note_text=f"[VALIDATED] Recommendation #{recommendation_id} for {rec.crop_type} ({rec.season}) was reviewed and approved."
    )
    db.add(note)
    db.commit()
    return {"status": "approved", "detail": "Recommendation validated successfully."}

@router.post("/profile", response_model=OfficerProfileResponse)
def create_or_update_officer_profile(
    profile_in: OfficerProfileCreate,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    profile = current_user.officer_profile
    if not profile:
        profile = OfficerProfile(
            user_id=current_user.id,
            full_name=profile_in.full_name,
            national_id=profile_in.national_id,
            academic_qualification=profile_in.academic_qualification,
            professional_registration_number=profile_in.professional_registration_number,
            work_experience_years=profile_in.work_experience_years,
            preferred_district=profile_in.preferred_district,
            preferred_sector=profile_in.preferred_sector,
            preferred_cell=profile_in.preferred_cell,
            institutional_affiliation=profile_in.institutional_affiliation,
            farmer_group_coverage_coops=profile_in.farmer_group_coverage_coops,
            input_distribution_role_plan=profile_in.input_distribution_role_plan,
            technical_competency_declaration=profile_in.technical_competency_declaration,
            monitoring_commitment=profile_in.monitoring_commitment,
            certificate_name=profile_in.certificate_name,
            status="pending"
        )
        db.add(profile)
    else:
        profile.full_name = profile_in.full_name
        profile.national_id = profile_in.national_id
        profile.academic_qualification = profile_in.academic_qualification
        profile.professional_registration_number = profile_in.professional_registration_number
        profile.work_experience_years = profile_in.work_experience_years
        profile.preferred_district = profile_in.preferred_district
        profile.preferred_sector = profile_in.preferred_sector
        profile.preferred_cell = profile_in.preferred_cell
        profile.institutional_affiliation = profile_in.institutional_affiliation
        profile.farmer_group_coverage_coops = profile_in.farmer_group_coverage_coops
        profile.input_distribution_role_plan = profile_in.input_distribution_role_plan
        profile.technical_competency_declaration = profile_in.technical_competency_declaration
        profile.monitoring_commitment = profile_in.monitoring_commitment
        profile.certificate_name = profile_in.certificate_name
        profile.status = "pending"
    db.commit()
    db.refresh(profile)
    return profile

@router.get("/profile", response_model=OfficerProfileResponse)
def get_officer_profile(
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    if not current_user.officer_profile:
        raise HTTPException(status_code=404, detail="Officer profile not found. Please complete profile setup.")
    return current_user.officer_profile

@router.post("/farmers/{farmer_id}/approve")
def approve_farmer(
    farmer_id: int,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    profile = check_farmer_assignment(db, current_user.id, farmer_id)
    profile.is_approved = True
    db.commit()
    return {"status": "success", "detail": f"Farmer {profile.full_name} approved successfully to work with you."}

@router.post("/farmers/{farmer_id}/meetings", response_model=FarmerMeetingResponse)
def schedule_meeting(
    farmer_id: int,
    meeting_in: FarmerMeetingCreate,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    check_farmer_assignment(db, current_user.id, farmer_id)
    meeting = FarmerMeeting(
        officer_id=current_user.id,
        farmer_id=farmer_id,
        meeting_at=meeting_in.meeting_at,
        purpose=meeting_in.purpose,
        status="approved"
    )
    db.add(meeting)
    db.commit()
    db.refresh(meeting)
    return meeting

@router.get("/farmers/{farmer_id}/meetings", response_model=List[FarmerMeetingResponse])
def get_meetings(
    farmer_id: int,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    check_farmer_assignment(db, current_user.id, farmer_id)
    meetings = db.query(FarmerMeeting).filter(
        FarmerMeeting.officer_id == current_user.id,
        FarmerMeeting.farmer_id == farmer_id
    ).order_by(FarmerMeeting.meeting_at.asc()).all()
    return meetings

@router.get("/meetings", response_model=List[FarmerMeetingResponse])
def get_officer_meetings(
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    meetings = db.query(FarmerMeeting).filter(
        FarmerMeeting.officer_id == current_user.id
    ).order_by(FarmerMeeting.meeting_at.asc()).all()
    return meetings

@router.put("/meetings/{meeting_id}/approve", response_model=FarmerMeetingResponse)
def approve_meeting(
    meeting_id: int,
    meeting_update: FarmerMeetingUpdate,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    meeting = db.query(FarmerMeeting).filter(
        FarmerMeeting.id == meeting_id,
        FarmerMeeting.officer_id == current_user.id
    ).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting request not found or access denied")
        
    if meeting_update.meeting_at:
        meeting.meeting_at = meeting_update.meeting_at
    if meeting_update.status:
        meeting.status = meeting_update.status
    else:
        meeting.status = "approved"
        
    db.commit()
    db.refresh(meeting)
    return meeting

# Helper to map flagged issue response
def officer_map_flagged_issue(db: Session, issue: FlaggedIssue):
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

@router.get("/farmers/{farmer_id}/flags", response_model=List[FlaggedIssueResponse])
def get_farmer_flags(
    farmer_id: int,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    check_farmer_assignment(db, current_user.id, farmer_id)
    issues = db.query(FlaggedIssue).filter(FlaggedIssue.farmer_id == farmer_id).order_by(FlaggedIssue.id.desc()).all()
    return [officer_map_flagged_issue(db, issue) for issue in issues]

@router.post("/farmers/flags", response_model=FlaggedIssueResponse)
def create_farmer_flag(
    issue_in: FlaggedIssueCreate,
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    check_farmer_assignment(db, current_user.id, issue_in.farmer_id)
    
    new_issue = FlaggedIssue(
        officer_id=current_user.id,
        farmer_id=issue_in.farmer_id,
        category=issue_in.category,
        description=issue_in.description,
        status="open"
    )
    db.add(new_issue)
    db.commit()
    db.refresh(new_issue)
    return officer_map_flagged_issue(db, new_issue)

@router.put("/flagged-issues/{issue_id}/resolve", response_model=FlaggedIssueResponse)
def resolve_farmer_flag(
    issue_id: int,
    resolution: dict,  # {"admin_note": "..."}
    current_user: User = Depends(require_officer),
    db: Session = Depends(get_db)
):
    issue = db.query(FlaggedIssue).filter(FlaggedIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")
        
    # Verify assignment
    check_farmer_assignment(db, current_user.id, issue.farmer_id)
    
    issue.status = "resolved"
    issue.resolved_at = datetime.utcnow()
    issue.resolved_by_id = current_user.id
    issue.resolved_by_role = "officer"
    issue.admin_note = resolution.get("admin_note", "Resolved by Officer.")
    
    db.commit()
    db.refresh(issue)
    return officer_map_flagged_issue(db, issue)

