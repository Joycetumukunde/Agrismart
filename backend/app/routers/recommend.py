import os
import joblib
import numpy as np
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, FarmerProfile, Recommendation
from ..schemas import RecommendationCreate, RecommendationResponse
from ..dependencies import get_current_user, require_farmer

router = APIRouter(tags=["recommendations"])

MODEL_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "ml", "models", "agrismart_model.pkl")

from .weather import get_weather_forecast

def get_dynamic_rainfall_level(district: str) -> str:
    """Queries live/simulated weather for the district and maps it to ML rainfall_level feature."""
    try:
        data = get_weather_forecast(district)
        humidity = data.get("humidity_pct", 60)
        rain = data.get("rain_1h_mm", 0.0)
        
        # Dynamic translation
        if rain > 5.0 or humidity >= 85:
            return "High"
        elif rain > 1.0 or humidity >= 60:
            return "Medium"
        else:
            return "Low"
    except Exception as e:
        print(f"Weather integration failed: {e}. Falling back to default Medium.")
        return "Medium"

def rule_based_fallback(crop: str, soil: str, land_size: float, rainfall: str) -> dict:
    """RAB guidelines rule engine fallback when ML pickle is not found."""
    
    # Defaults
    fert_type = "NPK"
    base_qty = 100
    seed = "RAB Selection"
    pest_needed = False
    pest_type = "None"
    
    if crop == "Maize":
        fert_type = "NPK" if soil in ["Volcanic", "Clay"] else ("DAP" if soil == "Loam" else "Urea")
        base_qty = 150 if soil == "Volcanic" else (100 if soil in ["Loam", "Clay"] else 75)
        seed = "Z607" if soil in ["Volcanic", "Clay"] else ("H628" if soil == "Loam" else "Pool 9A")
        pest_needed = soil in ["Volcanic", "Loam"]
        pest_type = "Cypermethrin" if pest_needed else "None"
        
    elif crop == "Beans":
        fert_type = "DAP"
        base_qty = 50 if soil in ["Volcanic", "Clay"] else (60 if soil == "Loam" else 40)
        seed = "CAB2" if soil in ["Volcanic", "Loam"] else ("RWR1180" if soil == "Clay" else "Colta")
        pest_needed = soil == "Volcanic"
        pest_type = "Mancozeb" if pest_needed else "None"
        
    elif crop == "Irish Potato":
        fert_type = "NPK" if soil in ["Volcanic", "Loam", "Sandy"] else "DAP"
        base_qty = 200 if soil == "Volcanic" else (150 if soil == "Loam" else 100)
        seed = "Kinigi" if soil == "Volcanic" else ("Cruza" if soil in ["Loam", "Clay"] else "Mabondo")
        pest_needed = soil in ["Volcanic", "Loam", "Sandy"]
        pest_type = "Mancozeb" if pest_needed else "None"
        
    elif crop == "Wheat":
        fert_type = "NPK" if soil in ["Loam", "Volcanic"] else "DAP"
        base_qty = 120 if soil == "Volcanic" else (100 if soil in ["Clay", "Loam"] else 80)
        seed = "Nyamurunga" if soil in ["Volcanic", "Clay"] else "Nzeli"
        pest_needed = soil in ["Volcanic", "Clay"]
        pest_type = "Propiconazole" if pest_needed else "None"
        
    elif crop == "Sorghum":
        fert_type = "Urea" if soil in ["Sandy", "Clay", "Volcanic"] else "DAP"
        base_qty = 70 if soil == "Volcanic" else (60 if soil == "Clay" else 50)
        seed = "Gisha" if soil in ["Volcanic", "Clay"] else "IS20724"
        
    elif crop == "Cassava":
        fert_type = "NPK"
        base_qty = 120 if soil in ["Loam", "Volcanic"] else 80
        seed = "MH95" if soil in ["Sandy", "Loam"] else "RAB1"
        
    elif crop == "Rice":
        fert_type = "Urea" if soil == "Clay" else "NPK"
        base_qty = 160 if soil == "Clay" else 120
        seed = "Yunis" if soil == "Clay" else "WAT311"
        pest_needed = True
        pest_type = "Cypermethrin"
        
    elif crop == "Sweet Potato":
        fert_type = "NPK"
        base_qty = 90 if soil in ["Loam", "Clay"] else 60
        seed = "Ceredo" if soil == "Loam" else "Kemb10"
        
    elif crop == "Soybeans":
        fert_type = "DAP"
        base_qty = 70 if soil == "Loam" else 50
        seed = "Pekin" if soil == "Loam" else "Soya1"
        
    elif crop == "Tomato":
        fert_type = "NPK"
        base_qty = 180 if soil in ["Volcanic", "Loam"] else 120
        seed = "Roma" if soil == "Loam" else "Assila"
        pest_needed = True
        pest_type = "Mancozeb" if soil == "Volcanic" else "Cypermethrin"
        
    elif crop == "Cabbage":
        fert_type = "Urea"
        base_qty = 110 if soil in ["Volcanic", "Loam"] else 80
        seed = "Gloria" if soil == "Loam" else "Copenhagen"
        
    elif crop == "Coffee":
        fert_type = "NPK"
        base_qty = 220 if soil == "Volcanic" else 160
        seed = "Arabica" if soil == "Volcanic" else "Jackson"
        pest_needed = True
        pest_type = "Cypermethrin"
        
    elif crop == "Tea":
        fert_type = "NPK"
        base_qty = 250 if soil == "Volcanic" else 200
        seed = "Assam" if soil == "Volcanic" else "Clone 31"
        
    # Scale base quantity with rainfall
    if rainfall == "High":
        base_qty += 10
    elif rainfall == "Low":
        base_qty -= 10
        
    return {
        "fertilizer_type": fert_type,
        "fertilizer_qty_kg_ha": float(base_qty),
        "seed_variety": seed,
        "pesticide_needed": pest_needed,
        "pesticide_type": pest_type,
        "confidence_score": 0.95
    }

@router.post("/api/v1/recommend", response_model=RecommendationResponse)
def get_recommendation(
    rec_in: RecommendationCreate,
    current_user: User = Depends(require_farmer),
    db: Session = Depends(get_db)
):
    # 1. Fetch farmer's profile for district and soil type
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(
            status_code=400,
            detail="Profile not found. Farmers must complete profile setup before requesting recommendations."
        )
        
    district = rec_in.district if rec_in.district else profile.district
    soil_type = profile.soil_type
    rainfall = get_dynamic_rainfall_level(district)
    
    # Auto-default crop if not specified
    crop_type = rec_in.crop_type
    if not crop_type or crop_type.strip() == "":
        if "Season A" in rec_in.season:
            crop_type = profile.crop_season_a
        elif "Season B" in rec_in.season:
            crop_type = profile.crop_season_b
        elif "Season C" in rec_in.season:
            crop_type = profile.crop_season_c
        
        if not crop_type:
            crop_type = profile.primary_crop
            
    # 2. Try loading ML Model Package
    if os.path.exists(MODEL_PATH):
        try:
            package = joblib.load(MODEL_PATH)
            models = package["models"]
            encoders = package["encoders"]
            features = package["features"]
            
            # Encode incoming features
            encoded_feats = {}
            for col in ["district", "soil_type", "crop_type", "season", "rainfall_level"]:
                le = encoders[col]
                val = district if col == "district" else (soil_type if col == "soil_type" else (crop_type if col == "crop_type" else (rec_in.season if col == "season" else rainfall)))
                
                # Handle unseen category
                if val not in le.classes_:
                    # Fallback to first class or nearest
                    encoded_feats[col] = 0
                else:
                    encoded_feats[col] = le.transform([val])[0]
                    
            # Build input array matching trained features
            input_row = []
            for col in features:
                if col == "land_size_ha":
                    input_row.append(rec_in.land_size_ha)
                else:
                    input_row.append(encoded_feats[col])
                    
            input_arr = np.array([input_row])
            
            # Predict for all 5 targets
            preds = {}
            probs = []
            for target in ["fertilizer_type", "fertilizer_qty_kg_ha", "seed_variety", "pesticide_needed", "pesticide_type"]:
                model = models[target]
                pred_idx = model.predict(input_arr)[0]
                
                # Get confidence (max probability)
                pred_prob = np.max(model.predict_proba(input_arr)[0])
                probs.append(pred_prob)
                
                # Decode if standard classification target
                if target in encoders:
                    preds[target] = encoders[target].inverse_transform([pred_idx])[0]
                else:
                    preds[target] = pred_idx
                    
            confidence = float(np.mean(probs))
            
            # 3. Create Recommendation Model Instance
            recommendation = Recommendation(
                farmer_id=current_user.id,
                crop_type=crop_type,
                season=rec_in.season,
                soil_condition=rec_in.soil_condition,
                budget_rwf=rec_in.budget_rwf,
                budget_seasons=rec_in.budget_seasons,
                land_size_ha=rec_in.land_size_ha,
                fertilizer_type=preds["fertilizer_type"],
                fertilizer_qty_kg_ha=float(preds["fertilizer_qty_kg_ha"]),
                seed_variety=preds["seed_variety"],
                pesticide_needed=bool(preds["pesticide_needed"]),
                pesticide_type=preds["pesticide_type"] if preds["pesticide_needed"] else "None",
                confidence_score=round(confidence, 2)
            )
            db.add(recommendation)
            db.commit()
            db.refresh(recommendation)
            return recommendation
            
        except Exception as e:
            # If ML prediction fails, log and fallback to rule-based
            print(f"ML Inference failed, falling back to rule engine. Error: {e}")
            
    # 4. Fallback execution
    fallback_res = rule_based_fallback(crop_type, soil_type, rec_in.land_size_ha, rainfall)
    recommendation = Recommendation(
        farmer_id=current_user.id,
        crop_type=crop_type,
        season=rec_in.season,
        soil_condition=rec_in.soil_condition,
        budget_rwf=rec_in.budget_rwf,
        budget_seasons=rec_in.budget_seasons,
        land_size_ha=rec_in.land_size_ha,
        fertilizer_type=fallback_res["fertilizer_type"],
        fertilizer_qty_kg_ha=fallback_res["fertilizer_qty_kg_ha"],
        seed_variety=fallback_res["seed_variety"],
        pesticide_needed=fallback_res["pesticide_needed"],
        pesticide_type=fallback_res["pesticide_type"],
        confidence_score=fallback_res["confidence_score"]
    )
    db.add(recommendation)
    db.commit()
    db.refresh(recommendation)
    return recommendation
