import os
import json
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score

# Define directories
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATASET_CSV = os.path.join(BASE_DIR, "ml", "dataset", "rwanda_agro_dataset.csv")
MODEL_PATH = os.path.join(BASE_DIR, "ml", "models", "agrismart_model.pkl")
RESULTS_DIR = os.path.join(BASE_DIR, "ml", "results")

os.makedirs(RESULTS_DIR, exist_ok=True)

def run_evaluation():
    print("Starting Model Evaluation...")
    
    # Check if files exist
    if not os.path.exists(DATASET_CSV):
        raise FileNotFoundError(f"Dataset not found at {DATASET_CSV}")
    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError(f"Model package not found at {MODEL_PATH}")
        
    # Load dataset
    df = pd.read_csv(DATASET_CSV, keep_default_na=False)
    print(f"Loaded dataset: {len(df)} records.")
    
    # Load model package
    package = joblib.load(MODEL_PATH)
    models = package["models"]
    encoders = package["encoders"]
    features = package["features"]
    target_cols = package["targets"]
    
    # Encode features using saved LabelEncoders
    X = df.copy()
    feature_cols = ["district", "soil_type", "crop_type", "season", "rainfall_level"]
    for col in feature_cols:
        le = encoders[col]
        # In case there are values in dataset not in encoder classes
        X[col] = X[col].apply(lambda val: le.transform([val])[0] if val in le.classes_ else 0)
        
    X_features = X[features]
    
    # Split indices (using exact same split configuration as training)
    indices = np.arange(len(df))
    _, test_idx = train_test_split(indices, test_size=0.2, random_state=42)
    X_test = X_features.iloc[test_idx]
    
    results = {}
    
    print("\nEvaluating each target model...")
    for target in target_cols:
        # Prepare ground truth
        y_true_raw = df[target].values
        
        # Decode target values if they were label-encoded
        if target in encoders and target != "pesticide_needed":
            le = encoders[target]
            y_true = le.transform(df[target])
        else:
            y_true = y_true_raw
            
        y_true_test = y_true[test_idx]
        
        # Run prediction
        clf = models[target]
        y_pred = clf.predict(X_test)
        
        # Calculate classification metrics
        acc = accuracy_score(y_true_test, y_pred)
        prec = precision_score(y_true_test, y_pred, average='weighted', zero_division=0)
        rec = recall_score(y_true_test, y_pred, average='weighted', zero_division=0)
        f1 = f1_score(y_true_test, y_pred, average='weighted', zero_division=0)
        
        results[target] = {
            "accuracy": round(float(acc), 4),
            "precision": round(float(prec), 4),
            "recall": round(float(rec), 4),
            "f1_score": round(float(f1), 4)
        }
        
        print(f"Target: {target:22} | Acc: {acc:.4f} | Prec: {prec:.4f} | Rec: {rec:.4f} | F1: {f1:.4f}")
        
    # Save results as JSON
    results_json_path = os.path.join(RESULTS_DIR, "evaluation_metrics.json")
    with open(results_json_path, "w") as f:
        json.dump(results, f, indent=4)
        
    # Generate markdown table representation
    markdown_table = [
        "| Target Variable | Accuracy | Precision (Weighted) | Recall (Weighted) | F1-Score (Weighted) |",
        "| :--- | :---: | :---: | :---: | :---: |"
    ]
    for target, metrics in results.items():
        markdown_table.append(
            f"| `{target}` | {metrics['accuracy']:.4f} | {metrics['precision']:.4f} | {metrics['recall']:.4f} | {metrics['f1_score']:.4f} |"
        )
        
    markdown_path = os.path.join(RESULTS_DIR, "evaluation_table.md")
    with open(markdown_path, "w") as f:
        f.write("\n".join(markdown_table) + "\n")
        
    print(f"\nSaved JSON metrics to {results_json_path}")
    print(f"Saved Markdown table to {markdown_path}")
    
if __name__ == "__main__":
    run_evaluation()
