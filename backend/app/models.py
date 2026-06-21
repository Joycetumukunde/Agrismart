import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from .database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=True)
    hashed_pin = Column(String, nullable=False)
    raw_pin = Column(String, nullable=True)
    role = Column(String, default="farmer")  # 'farmer', 'officer', 'dealer', 'admin'
    language = Column(String, default="en")   # 'en', 'rw'
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    is_active = Column(Boolean, default=True)

    # Relationships
    profile = relationship("FarmerProfile", back_populates="user", uselist=False, foreign_keys="[FarmerProfile.user_id]")
    officer_profile = relationship("OfficerProfile", back_populates="user", uselist=False, foreign_keys="[OfficerProfile.user_id]")
    dealer_profile = relationship("DealerProfile", back_populates="user", uselist=False, foreign_keys="[DealerProfile.user_id]")
    recommendations = relationship("Recommendation", back_populates="farmer")
    chat_sessions = relationship("ChatSession", back_populates="farmer")
    
    # Assignments
    assigned_farmers = relationship(
        "ExtensionAssignment", 
        foreign_keys="[ExtensionAssignment.officer_id]",
        back_populates="officer"
    )
    assigned_officer = relationship(
        "ExtensionAssignment", 
        foreign_keys="[ExtensionAssignment.farmer_id]",
        back_populates="farmer"
    )

class FarmerProfile(Base):
    __tablename__ = "farmer_profiles"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    full_name = Column(String, nullable=False)
    district = Column(String, nullable=False)
    sector = Column(String, nullable=True, default="")
    cell = Column(String, nullable=True, default="")
    land_size_ha = Column(Float, nullable=False)
    soil_type = Column(String, nullable=False)
    primary_crop = Column(String, nullable=False)
    crop_season_a = Column(String, nullable=True)
    crop_season_b = Column(String, nullable=True)
    crop_season_c = Column(String, nullable=True)
    farming_experience_years = Column(Integer, nullable=False)
    nearest_dealer_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    is_approved = Column(Boolean, default=False)

    # Relationships
    user = relationship("User", back_populates="profile", foreign_keys=[user_id])

class OfficerProfile(Base):
    __tablename__ = "officer_profiles"
    
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    full_name = Column(String, nullable=False)
    national_id = Column(String, nullable=False)
    academic_qualification = Column(String, nullable=False)
    professional_registration_number = Column(String, nullable=False)
    work_experience_years = Column(Integer, nullable=False)
    preferred_district = Column(String, nullable=False)
    preferred_sector = Column(String, nullable=True, default="")
    preferred_cell = Column(String, nullable=True, default="")
    institutional_affiliation = Column(String, nullable=False)  # 'MINAGRI' or 'MINALOC'
    farmer_group_coverage_coops = Column(String, nullable=False)
    input_distribution_role_plan = Column(String, nullable=False)
    technical_competency_declaration = Column(String, nullable=False)
    monitoring_commitment = Column(String, nullable=False)
    status = Column(String, default="pending")  # 'pending', 'approved'
    assigned_district = Column(String, nullable=True)
    assigned_sector = Column(String, nullable=True)
    assigned_cell = Column(String, nullable=True)
    certificate_name = Column(String, nullable=True)
    
    # Relationships
    user = relationship("User", back_populates="officer_profile", foreign_keys=[user_id])

class DealerProfile(Base):
    __tablename__ = "dealer_profiles"
    
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    store_name = Column(String, nullable=False)
    location = Column(String, nullable=False)
    contact_phone = Column(String, nullable=False)
    
    # Relationships
    user = relationship("User", back_populates="dealer_profile", foreign_keys=[user_id])

class ExtensionAssignment(Base):
    __tablename__ = "extension_assignments"
    
    officer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    assigned_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    officer = relationship("User", foreign_keys=[officer_id], back_populates="assigned_farmers")
    farmer = relationship("User", foreign_keys=[farmer_id], back_populates="assigned_officer")

class Recommendation(Base):
    __tablename__ = "recommendations"
    
    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    crop_type = Column(String, nullable=False)
    season = Column(String, nullable=False)
    soil_condition = Column(String, nullable=True)
    budget_rwf = Column(Float, nullable=False)
    budget_seasons = Column(Integer, default=1)
    land_size_ha = Column(Float, nullable=False)
    
    # ML Outputs
    fertilizer_type = Column(String, nullable=False)
    fertilizer_qty_kg_ha = Column(Float, nullable=False)
    seed_variety = Column(String, nullable=False)
    pesticide_needed = Column(Boolean, default=False)
    pesticide_type = Column(String, nullable=True)
    confidence_score = Column(Float, default=1.0)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    farmer = relationship("User", back_populates="recommendations")
    chat_sessions = relationship("ChatSession", back_populates="recommendation", cascade="all, delete-orphan")
    orders = relationship("DealerOrder", back_populates="recommendation")

class ChatSession(Base):
    __tablename__ = "chat_sessions"
    
    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    recommendation_id = Column(Integer, ForeignKey("recommendations.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    farmer = relationship("User", back_populates="chat_sessions")
    recommendation = relationship("Recommendation", back_populates="chat_sessions")
    messages = relationship("ChatMessage", back_populates="session", cascade="all, delete-orphan")

class ChatMessage(Base):
    __tablename__ = "chat_messages"
    
    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("chat_sessions.id", ondelete="CASCADE"), nullable=False)
    role = Column(String, nullable=False)  # 'user', 'assistant'
    content = Column(String, nullable=False)
    language = Column(String, default="en")  # 'en', 'rw'
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    session = relationship("ChatSession", back_populates="messages")

class FieldNote(Base):
    __tablename__ = "field_notes"
    
    id = Column(Integer, primary_key=True, index=True)
    officer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    note_text = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class FlaggedIssue(Base):
    __tablename__ = "flagged_issues"
    
    id = Column(Integer, primary_key=True, index=True)
    officer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    category = Column(String, nullable=False)
    description = Column(String, nullable=False)
    status = Column(String, default="open")  # 'open', 'resolved'
    resolved_at = Column(DateTime, nullable=True)
    admin_note = Column(String, nullable=True)
    resolved_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    resolved_by_role = Column(String, nullable=True)


class DealerOrder(Base):
    __tablename__ = "dealer_orders"
    
    id = Column(Integer, primary_key=True, index=True)
    recommendation_id = Column(Integer, ForeignKey("recommendations.id", ondelete="CASCADE"), nullable=False)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    dealer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    items = Column(JSON, nullable=False)  # Structured list of inputs + quantity + cost
    status = Column(String, default="pending")  # 'pending', 'confirmed', 'fulfilled'
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    recommendation = relationship("Recommendation", back_populates="orders")

class DealerStock(Base):
    __tablename__ = "dealer_stock"
    
    id = Column(Integer, primary_key=True, index=True)
    dealer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    input_name = Column(String, nullable=False)
    quantity_available = Column(Float, nullable=False)
    unit = Column(String, default="kg")
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class MLModelVersion(Base):
    __tablename__ = "ml_model_versions"
    
    id = Column(Integer, primary_key=True, index=True)
    version_tag = Column(String, nullable=False, unique=True)
    accuracy = Column(Float, nullable=False)
    f1_score = Column(Float, nullable=False)
    trained_at = Column(DateTime, default=datetime.datetime.utcnow)
    is_active = Column(Boolean, default=False)

class DistrictAssignment(Base):
    __tablename__ = "district_assignments"
    
    district = Column(String, primary_key=True, index=True)
    officer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    assigned_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    officer = relationship("User")

class FarmerMeeting(Base):
    __tablename__ = "farmer_meetings"
    
    id = Column(Integer, primary_key=True, index=True)
    officer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    meeting_at = Column(DateTime, nullable=False)
    purpose = Column(String, nullable=False)
    status = Column(String, default="pending")  # 'pending', 'approved'
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    officer = relationship("User", foreign_keys=[officer_id])
    farmer = relationship("User", foreign_keys=[farmer_id])


