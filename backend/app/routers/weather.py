import os
import requests
from fastapi import APIRouter, Query, HTTPException

router = APIRouter(prefix="/api/v1/weather", tags=["weather"])

OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "31323adfbfc33341a55da8a307ced384")

DISTRICT_PROFILES = {
    # City of Kigali
    "Gasabo": {"soil": "Loam", "rain": 950, "temp": 22.0, "ph": 6.0},
    "Kicukiro": {"soil": "Loam", "rain": 920, "temp": 22.5, "ph": 6.1},
    "Nyarugenge": {"soil": "Loam", "rain": 940, "temp": 22.2, "ph": 6.0},
    # Northern Province
    "Burera": {"soil": "Volcanic", "rain": 1200, "temp": 16.0, "ph": 5.6},
    "Gakenke": {"soil": "Volcanic", "rain": 1150, "temp": 17.5, "ph": 5.8},
    "Gicumbi": {"soil": "Clay", "rain": 1100, "temp": 16.5, "ph": 5.4},
    "Musanze": {"soil": "Volcanic", "rain": 1250, "temp": 15.5, "ph": 5.8},
    "Rulindo": {"soil": "Clay", "rain": 1050, "temp": 18.0, "ph": 5.5},
    # Southern Province
    "Gisagara": {"soil": "Clay", "rain": 1020, "temp": 21.0, "ph": 5.3},
    "Huye": {"soil": "Loam", "rain": 1000, "temp": 21.5, "ph": 5.9},
    "Kamonyi": {"soil": "Loam", "rain": 980, "temp": 21.8, "ph": 6.0},
    "Muhanga": {"soil": "Loam", "rain": 1020, "temp": 20.5, "ph": 5.8},
    "Nyamagabe": {"soil": "Clay", "rain": 1150, "temp": 17.0, "ph": 4.9},
    "Nyanza": {"soil": "Loam", "rain": 990, "temp": 21.7, "ph": 5.9},
    "Nyaruguru": {"soil": "Clay", "rain": 1120, "temp": 17.5, "ph": 5.0},
    "Ruhango": {"soil": "Loam", "rain": 995, "temp": 21.5, "ph": 5.8},
    # Eastern Province
    "Bugesera": {"soil": "Sandy", "rain": 820, "temp": 25.0, "ph": 6.8},
    "Gatsibo": {"soil": "Sandy", "rain": 880, "temp": 24.0, "ph": 6.5},
    "Kayonza": {"soil": "Sandy", "rain": 850, "temp": 24.5, "ph": 6.6},
    "Kirehe": {"soil": "Sandy", "rain": 830, "temp": 24.8, "ph": 6.7},
    "Ngoma": {"soil": "Loam", "rain": 900, "temp": 23.5, "ph": 6.4},
    "Nyagatare": {"soil": "Sandy", "rain": 810, "temp": 25.5, "ph": 6.9},
    "Rwamagana": {"soil": "Loam", "rain": 920, "temp": 23.0, "ph": 6.3},
    # Western Province
    "Karongi": {"soil": "Clay", "rain": 1100, "temp": 19.5, "ph": 5.4},
    "Ngororero": {"soil": "Clay", "rain": 1120, "temp": 18.5, "ph": 5.3},
    "Nyabihu": {"soil": "Volcanic", "rain": 1280, "temp": 14.5, "ph": 5.7},
    "Nyamasheke": {"soil": "Clay", "rain": 1200, "temp": 19.0, "ph": 5.2},
    "Rubavu": {"soil": "Volcanic", "rain": 1180, "temp": 18.0, "ph": 5.9},
    "Rusizi": {"soil": "Loam", "rain": 1150, "temp": 20.0, "ph": 6.1},
    "Rutsiro": {"soil": "Clay", "rain": 1150, "temp": 18.0, "ph": 5.3}
}

def get_simulated_weather(location: str) -> dict:
    """Provides high-fidelity, geographically realistic Rwandan weather mock when API key is missing."""
    loc = location.lower()
    
    # Defaults
    temp = 22.0
    humidity = 60
    description = "Scattered Clouds"
    clouds = 40
    rain_mm = 0.0
    wind_speed = 3.5
    
    # Search for matching district profile
    matched_profile = None
    for d_name, prof in DISTRICT_PROFILES.items():
        if d_name.lower() in loc:
            matched_profile = prof
            break
            
    if matched_profile:
        base_temp = matched_profile["temp"]
        base_rain = matched_profile["rain"]
        
        # High rainfall -> cooler highland, high humidity, higher rain_mm
        if base_rain > 1100:
            temp = base_temp
            humidity = 85
            description = "Light Rain & Mountain Mist"
            clouds = 85
            rain_mm = 5.5
            wind_speed = 2.5
        elif base_rain < 900:
            temp = base_temp
            humidity = 45
            description = "Clear & Sunny"
            clouds = 15
            rain_mm = 0.0
            wind_speed = 4.5
        else:
            temp = base_temp
            humidity = 65
            description = "Passing Showers"
            clouds = 55
            rain_mm = 1.8
            wind_speed = 3.0
            
    return {
        "location": location.capitalize(),
        "temperature_c": temp,
        "humidity_pct": humidity,
        "description": description,
        "cloud_cover_pct": clouds,
        "rain_1h_mm": rain_mm,
        "wind_speed_mps": wind_speed
    }

@router.get("")
def get_weather_forecast(location: str = Query(..., description="Rwanda district name")):
    if not location:
        raise HTTPException(status_code=400, detail="Location parameter is required")
        
    # Map district names to major towns recognized by OpenWeatherMap API
    query_location = location
    loc_lower = location.lower()
    if loc_lower == "bugesera":
        query_location = "Nyamata"
    elif loc_lower == "rulindo":
        query_location = "Tare"
        
    if OPENWEATHER_API_KEY:
        try:
            # Query live OpenWeatherMap API for Rwandan location
            url = f"https://api.openweathermap.org/data/2.5/weather?q={query_location},RW&appid={OPENWEATHER_API_KEY}&units=metric"
            res = requests.get(url, timeout=5)
            
            if res.status_code == 200:
                data = res.json()
                return {
                    "location": location.capitalize(),
                    "temperature_c": data["main"]["temp"],
                    "humidity_pct": data["main"]["humidity"],
                    "description": data["weather"][0]["description"].capitalize(),
                    "cloud_cover_pct": data["clouds"]["all"],
                    "rain_1h_mm": data.get("rain", {}).get("1h", 0.0),
                    "wind_speed_mps": data["wind"]["speed"]
                }
        except Exception as e:
            print(f"Failed to query live OpenWeatherMap API: {e}. Falling back to simulation.")
            
    # Zero-config local simulation fallback
    return get_simulated_weather(location)
