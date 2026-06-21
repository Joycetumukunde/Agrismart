import os
import joblib
import random
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import accuracy_score, f1_score

# Define directories
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATASET_DIR = os.path.join(BASE_DIR, "ml", "dataset")
MODELS_DIR = os.path.join(BASE_DIR, "ml", "models")

os.makedirs(DATASET_DIR, exist_ok=True)
os.makedirs(MODELS_DIR, exist_ok=True)

# 1. Define Rwandan constants and rules
DISTRICTS = [
    # Kigali City
    "Gasabo", "Kicukiro", "Nyarugenge",
    # Northern Province
    "Burera", "Gakenke", "Gicumbi", "Musanze", "Rulindo",
    # Southern Province
    "Gisagara", "Huye", "Kamonyi", "Muhanga", "Nyamagabe", "Nyanza", "Nyaruguru", "Ruhango",
    # Eastern Province
    "Bugesera", "Gatsibo", "Kayonza", "Kirehe", "Ngoma", "Nyagatare", "Rwamagana",
    # Western Province
    "Karongi", "Ngororero", "Nyabihu", "Nyamasheke", "Rubavu", "Rusizi", "Rutsiro"
]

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
SOIL_TYPES = ["Clay", "Loam", "Sandy", "Volcanic"]
CROP_TYPES = [
    "Maize", "Beans", "Irish Potato", "Wheat", "Sorghum", 
    "Cassava", "Rice", "Sweet Potato", "Soybeans", 
    "Tomato", "Cabbage", "Coffee", "Tea"
]
SEASONS = ["Season A", "Season B", "Season C"]
RAINFALL_LEVELS = ["Low", "Medium", "High"]

# Programmatic builder to guarantee complete coverage of all (crop, soil) pairs
RECOMMENDATION_RULES = {}

for crop in CROP_TYPES:
    for soil in SOIL_TYPES:
        # Defaults
        fert_type = "NPK"
        fert_qty = 100
        seed = "RAB Selection"
        pest_need = 0
        pest_type = "None"
        
        if crop == "Maize":
            fert_type = "NPK" if soil in ["Volcanic", "Clay"] else ("DAP" if soil == "Loam" else "Urea")
            fert_qty = 150 if soil == "Volcanic" else (100 if soil in ["Loam", "Clay"] else 75)
            seed = "Z607" if soil in ["Volcanic", "Clay"] else ("H628" if soil == "Loam" else "Pool 9A")
            pest_need = 1 if soil in ["Volcanic", "Loam"] else 0
            pest_type = "Cypermethrin" if pest_need else "None"
            
        elif crop == "Beans":
            fert_type = "DAP"
            fert_qty = 50 if soil in ["Volcanic", "Clay"] else (60 if soil == "Loam" else 40)
            seed = "CAB2" if soil in ["Volcanic", "Loam"] else ("RWR1180" if soil == "Clay" else "Colta")
            pest_need = 1 if soil == "Volcanic" else 0
            pest_type = "Mancozeb" if pest_need else "None"
            
        elif crop == "Irish Potato":
            fert_type = "NPK" if soil in ["Volcanic", "Loam", "Sandy"] else "DAP"
            fert_qty = 200 if soil == "Volcanic" else (150 if soil == "Loam" else 100)
            seed = "Kinigi" if soil == "Volcanic" else ("Cruza" if soil in ["Loam", "Clay"] else "Mabondo")
            pest_need = 1 if soil in ["Volcanic", "Loam", "Sandy"] else 0
            pest_type = "Mancozeb" if pest_need else "None"
            
        elif crop == "Wheat":
            fert_type = "NPK" if soil in ["Loam", "Volcanic"] else "DAP"
            fert_qty = 120 if soil == "Volcanic" else (100 if soil in ["Clay", "Loam"] else 80)
            seed = "Nyamurunga" if soil in ["Volcanic", "Clay"] else "Nzeli"
            pest_need = 1 if soil in ["Volcanic", "Clay"] else 0
            pest_type = "Propiconazole" if pest_need else "None"
            
        elif crop == "Sorghum":
            fert_type = "Urea" if soil in ["Sandy", "Clay", "Volcanic"] else "DAP"
            fert_qty = 70 if soil == "Volcanic" else (60 if soil == "Clay" else 50)
            seed = "Gisha" if soil in ["Volcanic", "Clay"] else "IS20724"
            
        elif crop == "Cassava":
            fert_type = "NPK"
            fert_qty = 120 if soil in ["Loam", "Volcanic"] else 80
            seed = "MH95" if soil in ["Sandy", "Loam"] else "RAB1"
            
        elif crop == "Rice":
            fert_type = "Urea" if soil == "Clay" else "NPK"
            fert_qty = 160 if soil == "Clay" else 120
            seed = "Yunis" if soil == "Clay" else "WAT311"
            pest_need = 1
            pest_type = "Cypermethrin"
            
        elif crop == "Sweet Potato":
            fert_type = "NPK"
            fert_qty = 90 if soil in ["Loam", "Clay"] else 60
            seed = "Ceredo" if soil == "Loam" else "Kemb10"
            
        elif crop == "Soybeans":
            fert_type = "DAP"
            fert_qty = 70 if soil == "Loam" else 50
            seed = "Pekin" if soil == "Loam" else "Soya1"
            
        elif crop == "Tomato":
            fert_type = "NPK"
            fert_qty = 180 if soil in ["Volcanic", "Loam"] else 120
            seed = "Roma" if soil == "Loam" else "Assila"
            pest_need = 1
            pest_type = "Mancozeb" if soil == "Volcanic" else "Cypermethrin"
            
        elif crop == "Cabbage":
            fert_type = "Urea"
            fert_qty = 110 if soil in ["Volcanic", "Loam"] else 80
            seed = "Gloria" if soil == "Loam" else "Copenhagen"
            
        elif crop == "Coffee":
            fert_type = "NPK"
            fert_qty = 220 if soil == "Volcanic" else 160
            seed = "Arabica" if soil == "Volcanic" else "Jackson"
            pest_need = 1
            pest_type = "Cypermethrin"
            
        elif crop == "Tea":
            fert_type = "NPK"
            fert_qty = 250 if soil == "Volcanic" else 200
            seed = "Assam" if soil == "Volcanic" else "Clone 31"
            
        RECOMMENDATION_RULES[(crop, soil)] = {
            "fertilizer_type": fert_type,
            "fertilizer_qty": float(fert_qty),
            "seed": seed,
            "pest_need": int(pest_need),
            "pest_type": pest_type
        }

def generate_synthetic_data(num_samples=2500):
    """Loads the Kaggle dataset, processes and geolocates it to Rwanda,
    applies RAB-based soil nutrient rules, and saves the final csv."""
    np.random.seed(42)
    random.seed(42)
    
    # Path to Kaggle dataset
    kaggle_csv = os.path.join(DATASET_DIR, "kaggle_extracted", "standardized_crops.csv")
    if not os.path.exists(kaggle_csv):
        raise FileNotFoundError(f"Kaggle standardized_crops.csv not found at: {kaggle_csv}")
        
    df_kaggle = pd.read_csv(kaggle_csv)
    
    # 1. Map Kaggle crop labels to AgriSmart crop types
    crop_mapping = {
        "maize": "Maize",
        "coffee": "Coffee",
        "rice": "Rice",
        "kidneybeans": "Beans",
        "blackgram": "Beans",
        "mothbeans": "Beans",
        "mungbean": "Beans",
        "lentil": "Beans",
        "pigeonpeas": "Beans"
    }
    
    df_kaggle["crop_type"] = df_kaggle["label"].str.lower().map(crop_mapping)
    # Filter out rows that are not mapped (we only want crops we support)
    df_kaggle = df_kaggle.dropna(subset=["crop_type"])
    
    # 2. Synthesize soil analysis entries for crops not in Kaggle
    non_kaggle_crops = ["Irish Potato", "Wheat", "Sorghum", "Cassava", "Sweet Potato", "Soybeans", "Tomato", "Cabbage", "Tea"]
    synth_data = []
    
    # Profiles: (min_N, max_N, min_P, max_P, min_K, max_K, min_ph, max_ph, min_temp, max_temp, min_hum, max_hum, min_rain, max_rain)
    profiles = {
        "Irish Potato": (30, 60, 80, 120, 150, 250, 5.0, 6.0, 15, 20, 70, 90, 1000, 1400),
        "Wheat": (60, 90, 40, 70, 40, 70, 5.5, 6.5, 15, 22, 55, 75, 800, 1200),
        "Sorghum": (30, 60, 30, 50, 30, 60, 5.5, 7.5, 22, 30, 40, 60, 500, 800),
        "Cassava": (20, 50, 20, 40, 50, 100, 4.5, 6.5, 22, 28, 60, 80, 700, 1100),
        "Sweet Potato": (30, 50, 30, 50, 80, 150, 5.2, 6.2, 20, 26, 60, 80, 750, 1000),
        "Soybeans": (15, 30, 40, 70, 40, 80, 6.0, 7.0, 20, 28, 65, 85, 800, 1100),
        "Tomato": (70, 110, 50, 90, 80, 140, 5.5, 6.8, 20, 27, 60, 85, 900, 1200),
        "Cabbage": (80, 130, 40, 70, 60, 110, 6.0, 7.2, 15, 21, 70, 90, 950, 1250),
        "Tea": (80, 120, 20, 40, 30, 60, 4.5, 5.5, 16, 22, 75, 90, 1200, 1600)
    }
    
    for crop in non_kaggle_crops:
        p = profiles[crop]
        # Generate 200 samples per crop to balance the dataset
        for _ in range(200):
            n = np.random.randint(p[0], p[1])
            p_val = np.random.randint(p[2], p[3])
            k = np.random.randint(p[4], p[5])
            ph = np.random.uniform(p[6], p[7])
            temp = np.random.uniform(p[8], p[9])
            hum = np.random.uniform(p[10], p[11])
            rain = np.random.uniform(p[12], p[13])
            synth_data.append({
                "N": n, "P": p_val, "K": k, 
                "temperature": temp, "humidity": hum, "ph": ph, "rainfall": rain,
                "crop_type": crop
            })
            
    df_synth = pd.DataFrame(synth_data)
    
    # Combine real Kaggle crop rows and synthesized crop rows
    df_combined = pd.concat([df_kaggle[["N", "P", "K", "temperature", "humidity", "ph", "rainfall", "crop_type"]], df_synth], ignore_index=True)
    
    # 3. Geolocate and compute agricultural inputs based on rules
    data = []
    
    target_nutrients = {
        "Maize": {"N": 100, "P": 60, "K": 60},
        "Beans": {"N": 30, "P": 60, "K": 50},
        "Irish Potato": {"N": 120, "P": 100, "K": 180},
        "Rice": {"N": 120, "P": 50, "K": 60},
        "Wheat": {"N": 90, "P": 50, "K": 50},
        "Sorghum": {"N": 60, "P": 40, "K": 40},
        "Cassava": {"N": 50, "P": 30, "K": 90},
        "Sweet Potato": {"N": 50, "P": 40, "K": 100},
        "Soybeans": {"N": 20, "P": 50, "K": 60},
        "Tomato": {"N": 100, "P": 80, "K": 120},
        "Cabbage": {"N": 120, "P": 60, "K": 80},
        "Coffee": {"N": 150, "P": 40, "K": 150},
        "Tea": {"N": 180, "P": 30, "K": 50}
    }
    
    pesticides = {
        "Maize": "Cypermethrin",
        "Beans": "Mancozeb",
        "Irish Potato": "Mancozeb",
        "Wheat": "Propiconazole",
        "Sorghum": "None",
        "Cassava": "None",
        "Rice": "Cypermethrin",
        "Sweet Potato": "None",
        "Soybeans": "None",
        "Tomato": "Mancozeb",
        "Cabbage": "None",
        "Coffee": "Cypermethrin",
        "Tea": "None"
    }

    for idx, row in df_combined.iterrows():
        temp = row["temperature"]
        rain = row["rainfall"]
        ph = row["ph"]
        n = row["N"]
        p_val = row["P"]
        k = row["K"]
        crop = row["crop_type"]
        hum = row["humidity"]
        
        # Geolocate using Euclidean distance to district climate profiles
        best_dist = float('inf')
        best_district = "Huye"
        for dist_name, prof in DISTRICT_PROFILES.items():
            d_temp = (temp - prof["temp"]) / 10.0
            d_rain = (rain - prof["rain"]) / 500.0
            d_ph = (ph - prof["ph"]) / 2.0
            dist_val = d_temp**2 + d_rain**2 + d_ph**2
            if dist_val < best_dist:
                best_dist = dist_val
                best_district = dist_name
                
        district = best_district
        soil_type = DISTRICT_PROFILES[district]["soil"]
            
        # Environmental features
        season = np.random.choice(["Season A", "Season B", "Season C"])
        land_size_ha = round(np.random.uniform(0.1, 5.0), 2)
        rainfall_level = "High" if rain > 1100 else ("Medium" if rain >= 900 else "Low")
        
        # Input Recommendation Calculation based on actual N-P-K-pH deficits
        targets = target_nutrients.get(crop, {"N": 80, "P": 50, "K": 60})
        def_N = max(0, targets["N"] - n)
        def_P = max(0, targets["P"] - p_val)
        def_K = max(0, targets["K"] - k)
        
        # Fertilizer Type
        if def_N == 0 and def_P == 0 and def_K == 0:
            fert_type = "None"
        elif def_N > def_P and def_N > def_K:
            fert_type = "Urea"
        elif def_P > def_N and def_P > def_K:
            fert_type = "DAP"
        else:
            fert_type = "NPK"
            
        # Fertilizer Quantity
        if fert_type == "None":
            fert_qty = 0.0
        else:
            # Base quantity scaled by nutrient deficit
            fert_qty = float(round(def_N * 1.2 + def_P * 1.5 + def_K * 0.8))
            fert_qty = max(40.0, min(250.0, fert_qty))
            
        # Seed Variety mapping identical to rule fallback
        if crop == "Maize":
            seed = "Z607" if soil_type in ["Volcanic", "Clay"] else ("H628" if soil_type == "Loam" else "Pool 9A")
        elif crop == "Beans":
            seed = "CAB2" if soil_type in ["Volcanic", "Loam"] else ("RWR1180" if soil_type == "Clay" else "Colta")
        elif crop == "Irish Potato":
            seed = "Kinigi" if soil_type == "Volcanic" else ("Cruza" if soil_type in ["Loam", "Clay"] else "Mabondo")
        elif crop == "Wheat":
            seed = "Nyamurunga" if soil_type in ["Volcanic", "Clay"] else "Nzeli"
        elif crop == "Sorghum":
            seed = "Gisha" if soil_type in ["Volcanic", "Clay"] else "IS20724"
        elif crop == "Cassava":
            seed = "MH95" if soil_type in ["Sandy", "Loam"] else "RAB1"
        elif crop == "Rice":
            seed = "Yunis" if soil_type == "Clay" else "WAT311"
        elif crop == "Sweet Potato":
            seed = "Ceredo" if soil_type == "Loam" else "Kemb10"
        elif crop == "Soybeans":
            seed = "Pekin" if soil_type == "Loam" else "Soya1"
        elif crop == "Tomato":
            seed = "Roma" if soil_type == "Loam" else "Assila"
        elif crop == "Cabbage":
            seed = "Gloria" if soil_type == "Loam" else "Copenhagen"
        elif crop == "Coffee":
            seed = "Arabica" if soil_type == "Volcanic" else "Jackson"
        elif crop == "Tea":
            seed = "Assam" if soil_type == "Volcanic" else "Clone 31"
        else:
            seed = "RAB Selection"
        
        # Pesticide Needed
        pest_susceptible = crop in ["Irish Potato", "Tomato", "Coffee", "Tea", "Rice", "Wheat", "Maize"]
        pest_needed = 1 if (hum > 78 and pest_susceptible and np.random.random() > 0.2) else 0
        pest_type = pesticides.get(crop, "None") if pest_needed else "None"
        
        data.append({
            "district": district,
            "soil_type": soil_type,
            "crop_type": crop,
            "season": season,
            "land_size_ha": land_size_ha,
            "rainfall_level": rainfall_level,
            "fertilizer_type": fert_type,
            "fertilizer_qty_kg_ha": fert_qty,
            "seed_variety": seed,
            "pesticide_needed": pest_needed,
            "pesticide_type": pest_type
        })
        
    df_rwanda = pd.DataFrame(data)
    csv_path = os.path.join(DATASET_DIR, "rwanda_agro_dataset.csv")
    df_rwanda.to_csv(csv_path, index=False)
    print(f"Processed {len(df_rwanda)} records and saved to {csv_path}")
    return df_rwanda


def train_pipeline():
    df = generate_synthetic_data()
    
    # Categorical columns to encode
    feature_cols = ["district", "soil_type", "crop_type", "season", "rainfall_level"]
    target_cols = ["fertilizer_type", "fertilizer_qty_kg_ha", "seed_variety", "pesticide_needed", "pesticide_type"]
    
    # We will fit separate LabelEncoders for each categorical column to ensure easy prediction decoding.
    encoders = {}
    X = df.copy()
    
    for col in feature_cols:
        le = LabelEncoder()
        X[col] = le.fit_transform(X[col])
        encoders[col] = le
        
    # We also keep numeric feature land_size_ha
    features = feature_cols + ["land_size_ha"]
    
    # Prepare target variables
    targets = {}
    for col in target_cols:
        if df[col].dtype == 'object':
            le = LabelEncoder()
            targets[col] = le.fit_transform(df[col])
            encoders[col] = le
        else:
            targets[col] = df[col].values
            
    # Train-test split
    X_train, X_test, y_train_dict, y_test_dict = {}, {}, {}, {}
    indices = np.arange(len(df))
    train_idx, test_idx = train_test_split(indices, test_size=0.2, random_state=42)
    
    X_train_df = X.iloc[train_idx][features]
    X_test_df = X.iloc[test_idx][features]
    
    models = {}
    eval_metrics = {}
    
    print("\nTraining models...")
    for target in target_cols:
        y_train = targets[target][train_idx]
        y_test = targets[target][test_idx]
        
        clf = RandomForestClassifier(n_estimators=100, max_depth=10, random_state=42)
        clf.fit(X_train_df, y_train)
        
        # Evaluate
        preds = clf.predict(X_test_df)
        acc = accuracy_score(y_test, preds)
        f1 = f1_score(y_test, preds, average='weighted')
        
        models[target] = clf
        eval_metrics[target] = {
            "accuracy": round(acc, 4),
            "f1_score": round(f1, 4)
        }
        print(f"Target: {target} | Accuracy: {acc:.4f} | F1-Score: {f1:.4f}")
        
    # Check accuracy threshold
    avg_accuracy = np.mean([metrics["accuracy"] for metrics in eval_metrics.values()])
    print(f"\nAverage Model Accuracy: {avg_accuracy:.4f}")
    if avg_accuracy < 0.75:
        raise ValueError(f"Model average accuracy {avg_accuracy:.4f} is below target threshold of 75%!")
        
    # Package and save
    model_package = {
        "models": models,
        "encoders": encoders,
        "features": features,
        "targets": target_cols,
        "metrics": eval_metrics
    }
    
    model_path = os.path.join(MODELS_DIR, "agrismart_model.pkl")
    joblib.dump(model_package, model_path)
    print(f"Successfully serialized and saved model to {model_path}")
    
if __name__ == "__main__":
    train_pipeline()
