from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime

# ================= AUTH SCHEMAS =================

class UserCreate(BaseModel):
    phone: str = Field(..., description="Phone number starting with +250")
    email: Optional[str] = None
    pin: str = Field(..., min_length=4, max_length=20, description="4 to 20 character security PIN or password")
    role: str = Field("farmer", description="Role: farmer, officer, dealer, admin")
    language: str = Field("en", description="Language preference: en, rw")
    full_name: Optional[str] = Field(None, description="Full name for farmers, officers, or admins")
    store_name: Optional[str] = Field(None, description="Store name for dealers")
    location: Optional[str] = Field(None, description="Work location / district for dealers")
    contact_phone: Optional[str] = Field(None, description="Contact phone for dealers")
    certificate_name: Optional[str] = None


class UserLogin(BaseModel):
    phone: str
    pin: str

class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str
    role: str
    language: str
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None

class TokenData(BaseModel):
    phone: Optional[str] = None
    role: Optional[str] = None

class PINChange(BaseModel):
    old_pin: str
    new_pin: str

class ForgotPINRequest(BaseModel):
    phone: str

class ResetPINRequest(BaseModel):
    phone: str
    otp: str
    new_pin: str

class UserResponse(BaseModel):
    id: int
    phone: str
    email: Optional[str] = None
    role: str
    language: str
    created_at: datetime
    is_active: bool

    class Config:
        from_attributes = True

# ================= PROFILE SCHEMAS =================

class FarmerProfileCreate(BaseModel):
    full_name: str
    district: str
    sector: Optional[str] = ""
    cell: Optional[str] = ""
    land_size_ha: float
    soil_type: str
    primary_crop: str
    crop_season_a: Optional[str] = None
    crop_season_b: Optional[str] = None
    crop_season_c: Optional[str] = None
    farming_experience_years: int
    nearest_dealer_id: Optional[int] = None

class AssignedOfficerResponse(BaseModel):
    id: int
    phone: str
    email: Optional[str] = None
    name: Optional[str] = None
    experience: Optional[int] = None
    qualification: Optional[str] = None
    focus: Optional[str] = None
    programs: Optional[str] = None
    pin: Optional[str] = None

    class Config:
        from_attributes = True

class FarmerProfileResponse(BaseModel):
    id: int
    user_id: int
    full_name: str
    district: str
    sector: Optional[str] = ""
    cell: Optional[str] = ""
    land_size_ha: float
    soil_type: str
    primary_crop: str
    crop_season_a: Optional[str] = None
    crop_season_b: Optional[str] = None
    crop_season_c: Optional[str] = None
    farming_experience_years: int
    nearest_dealer_id: Optional[int] = None
    is_approved: bool = False
    assigned_officer: Optional[AssignedOfficerResponse] = None

    class Config:
        from_attributes = True

class DealerProfileCreate(BaseModel):
    store_name: str
    location: str
    contact_phone: str

class DealerProfileResponse(BaseModel):
    user_id: int
    store_name: str
    location: str
    contact_phone: str

    class Config:
        from_attributes = True

# ================= RECOMMENDATION SCHEMAS =================

class RecommendationCreate(BaseModel):
    crop_type: str
    season: str
    soil_condition: Optional[str] = None
    budget_rwf: float
    budget_seasons: Optional[int] = 1
    land_size_ha: float
    district: Optional[str] = None

class RecommendationResponse(BaseModel):
    id: int
    farmer_id: int
    crop_type: str
    season: str
    soil_condition: Optional[str] = None
    budget_rwf: float
    budget_seasons: int
    land_size_ha: float
    fertilizer_type: str
    fertilizer_qty_kg_ha: float
    seed_variety: str
    pesticide_needed: bool
    pesticide_type: Optional[str] = None
    confidence_score: float
    created_at: datetime

    class Config:
        from_attributes = True

# ================= CHAT SCHEMAS =================

class ChatMessageCreate(BaseModel):
    content: str
    language: Optional[str] = "en"

class ChatMessageResponse(BaseModel):
    id: int
    session_id: int
    role: str
    content: str
    language: str
    created_at: datetime

    class Config:
        from_attributes = True

class ChatSessionCreate(BaseModel):
    recommendation_id: int

class ChatSessionResponse(BaseModel):
    id: int
    farmer_id: int
    recommendation_id: int
    created_at: datetime
    messages: List[ChatMessageResponse] = []

    class Config:
        from_attributes = True

class ChatResponse(BaseModel):
    response: str
    language: str

# ================= OFFICER SCHEMAS =================

class OfficerProfileCreate(BaseModel):
    full_name: str
    national_id: str
    academic_qualification: str
    professional_registration_number: str
    work_experience_years: int
    preferred_district: str
    preferred_sector: Optional[str] = ""
    preferred_cell: Optional[str] = ""
    institutional_affiliation: str
    farmer_group_coverage_coops: str
    input_distribution_role_plan: str
    technical_competency_declaration: str
    monitoring_commitment: str
    certificate_name: Optional[str] = None

class OfficerProfileResponse(BaseModel):
    user_id: int
    full_name: str
    national_id: str
    academic_qualification: str
    professional_registration_number: str
    work_experience_years: int
    preferred_district: str
    preferred_sector: Optional[str] = ""
    preferred_cell: Optional[str] = ""
    institutional_affiliation: str
    farmer_group_coverage_coops: str
    input_distribution_role_plan: str
    technical_competency_declaration: str
    monitoring_commitment: str
    status: str
    assigned_district: Optional[str] = None
    assigned_sector: Optional[str] = None
    assigned_cell: Optional[str] = None
    certificate_name: Optional[str] = None

    class Config:
        from_attributes = True

class FarmerMeetingCreate(BaseModel):
    meeting_at: datetime
    purpose: str

class FarmerMeetingUpdate(BaseModel):
    meeting_at: Optional[datetime] = None
    status: Optional[str] = None

class FarmerMeetingResponse(BaseModel):
    id: int
    officer_id: int
    farmer_id: int
    meeting_at: datetime
    purpose: str
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

class FieldNoteCreate(BaseModel):
    note_text: str

class FieldNoteResponse(BaseModel):
    id: int
    officer_id: int
    farmer_id: int
    note_text: str
    created_at: datetime

    class Config:
        from_attributes = True

class FlaggedIssueCreate(BaseModel):
    farmer_id: int
    category: str
    description: str

class FlaggedIssueResponse(BaseModel):
    id: int
    officer_id: int
    farmer_id: int
    category: str
    description: str
    status: str
    resolved_at: Optional[datetime] = None
    admin_note: Optional[str] = None
    resolved_by_id: Optional[int] = None
    resolved_by_role: Optional[str] = None
    resolved_by_name: Optional[str] = None
    officer_name: Optional[str] = None
    farmer_name: Optional[str] = None

    class Config:
        from_attributes = True

class ValidateRecommendation(BaseModel):
    status: str  # 'approved' or 'needs_review'
    note: Optional[str] = None

# ================= DEALER SCHEMAS =================

class DealerOrderResponse(BaseModel):
    id: int
    recommendation_id: int
    farmer_id: int
    dealer_id: int
    items: Dict[str, Any]
    status: str
    created_at: datetime
    farmer_name: Optional[str] = None
    farmer_phone: Optional[str] = None

    class Config:
        from_attributes = True

class DealerStockUpdate(BaseModel):
    input_name: str
    quantity_available: float
    unit: str = "kg"

class DealerStockResponse(BaseModel):
    id: int
    dealer_id: int
    input_name: str
    quantity_available: float
    unit: str
    updated_at: datetime

    class Config:
        from_attributes = True

# ================= ADMIN SCHEMAS =================

class UserUpdateAdmin(BaseModel):
    phone: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    pin: Optional[str] = None
    full_name: Optional[str] = None
    location: Optional[str] = None
    contact_phone: Optional[str] = None
    experience: Optional[int] = None
    qualification: Optional[str] = None
    primary_crop: Optional[str] = None
    land_size_ha: Optional[float] = None

class DistrictAssignmentCreate(BaseModel):
    district: str
    officer_id: int

class DistrictAssignmentResponse(BaseModel):
    district: str
    officer_id: int
    assigned_at: datetime
    officer: Optional[AssignedOfficerResponse] = None

    class Config:
        from_attributes = True

class UserResponseAdmin(BaseModel):
    id: int
    phone: str
    email: Optional[str] = None
    role: str
    language: str
    created_at: datetime
    is_active: bool
    full_name: Optional[str] = None
    pin: Optional[str] = None
    location: Optional[str] = None
    contact_phone: Optional[str] = None
    experience: Optional[int] = None
    qualification: Optional[str] = None
    certificate_name: Optional[str] = None

    class Config:
        from_attributes = True

class RecommendationAdminResponse(BaseModel):
    id: int
    farmer_id: int
    crop_type: str
    season: str
    soil_condition: Optional[str] = None
    budget_rwf: float
    budget_seasons: int
    land_size_ha: float
    fertilizer_type: str
    fertilizer_qty_kg_ha: float
    seed_variety: str
    pesticide_needed: bool
    pesticide_type: Optional[str] = None
    confidence_score: float
    created_at: datetime
    farmer_phone: Optional[str] = None
    farmer_name: Optional[str] = None

    class Config:
        from_attributes = True

class MLModelVersionResponse(BaseModel):
    id: int
    version_tag: str
    accuracy: float
    f1_score: float
    trained_at: datetime
    is_active: bool

    class Config:
        from_attributes = True

class SystemAnalytics(BaseModel):
    active_farmers: int
    active_officers: int
    active_dealers: int
    recommendations_issued: int
    chatbot_sessions: int
    geographic_coverage: Dict[str, int]
    flagged_issues_open: int
    flagged_issues_resolved: int
