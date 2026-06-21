import os
import json
import joblib
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.model_selection import train_test_split
from sklearn.metrics import confusion_matrix

# Define directories
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATASET_CSV = os.path.join(BASE_DIR, "ml", "dataset", "rwanda_agro_dataset.csv")
MODEL_PATH = os.path.join(BASE_DIR, "ml", "models", "agrismart_model.pkl")
RESULTS_DIR = os.path.join(BASE_DIR, "ml", "results")
METRICS_JSON = os.path.join(RESULTS_DIR, "evaluation_metrics.json")

os.makedirs(RESULTS_DIR, exist_ok=True)

# Set styling
sns.set_theme(style="whitegrid", context="talk")
plt.rcParams.update({
    "font.family": "sans-serif",
    "figure.titlesize": 22,
    "axes.titlesize": 16,
    "axes.labelsize": 14,
    "xtick.labelsize": 12,
    "ytick.labelsize": 12,
    "figure.dpi": 300
})

# Curated harmonious color palette
COLORS = ["#1E3A5F", "#2563EB", "#3B82F6", "#065F46", "#F97316", "#4C1D95"]

def main():
    print("Starting Plot Generation...")
    
    # Check dependencies and inputs
    if not os.path.exists(METRICS_JSON):
        raise FileNotFoundError(f"Evaluation metrics JSON not found. Run evaluate_model.py first.")
    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError(f"Model package not found.")
    if not os.path.exists(DATASET_CSV):
        raise FileNotFoundError(f"Dataset CSV not found.")
        
    with open(METRICS_JSON, "r") as f:
        metrics = json.load(f)
        
    package = joblib.load(MODEL_PATH)
    models = package["models"]
    encoders = package["encoders"]
    features = package["features"]
    target_cols = package["targets"]
    
    df = pd.read_csv(DATASET_CSV, keep_default_na=False)
    
    # 1. Target Accuracies Bar Chart
    plt.figure(figsize=(10, 6))
    targets_list = list(metrics.keys())
    accuracies = [metrics[t]["accuracy"] * 100 for t in targets_list]
    
    # Clean up labels for plotting
    clean_labels = [t.replace("_", " ").title() for t in targets_list]
    
    ax = sns.barplot(x=accuracies, y=clean_labels, hue=clean_labels, palette="viridis", legend=False)
    plt.xlim(0, 105)
    plt.xlabel("Accuracy (%)", fontweight="bold")
    plt.title("AgriSmart ML Models - Prediction Accuracy", pad=20, fontweight="bold")
    
    # Add values on the bars
    for i, v in enumerate(accuracies):
        ax.text(v + 1, i, f"{v:.2f}%", va="center", fontweight="bold", fontsize=11, color="#333333")
        
    plt.tight_layout()
    accuracy_plot_path = os.path.join(RESULTS_DIR, "target_accuracies.png")
    plt.savefig(accuracy_plot_path, dpi=300)
    plt.close()
    print(f"Saved accuracy chart to {accuracy_plot_path}")
    
    # 2. Feature Importances Subplots
    fig, axes = plt.subplots(3, 2, figsize=(16, 18))
    axes = axes.flatten()
    
    clean_features = [f.replace("_", " ").title() for f in features]
    
    for idx, target in enumerate(target_cols):
        clf = models[target]
        importances = clf.feature_importances_
        
        # Sort importances
        indices_sort = np.argsort(importances)[::-1]
        sorted_features = [clean_features[i] for i in indices_sort]
        sorted_importances = importances[indices_sort]
        
        sns.barplot(x=sorted_importances, y=sorted_features, ax=axes[idx], hue=sorted_features, palette="mako", legend=False)
        axes[idx].set_title(f"Target: {target.replace('_', ' ').title()}", fontweight="bold", pad=10)
        axes[idx].set_xlabel("Relative Importance")
        
    # Hide the 6th empty subplot
    axes[5].axis("off")
    
    plt.suptitle("AgriSmart AI Decision Engine - Feature Importances", fontweight="bold", y=0.98)
    plt.tight_layout()
    importances_plot_path = os.path.join(RESULTS_DIR, "feature_importances.png")
    plt.savefig(importances_plot_path, dpi=300)
    plt.close()
    print(f"Saved feature importances plot to {importances_plot_path}")
    
    # 3. Confusion Matrices Subplots (for fertilizer_type and pesticide_needed)
    # Re-run encode and split for predictions
    X = df.copy()
    feature_cols = ["district", "soil_type", "crop_type", "season", "rainfall_level"]
    for col in feature_cols:
        le = encoders[col]
        X[col] = X[col].apply(lambda val: le.transform([val])[0] if val in le.classes_ else 0)
        
    X_features = X[features]
    indices = np.arange(len(df))
    _, test_idx = train_test_split(indices, test_size=0.2, random_state=42)
    X_test = X_features.iloc[test_idx]
    
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(18, 8))
    
    # Fertilizer Type Confusion Matrix
    target_fert = "fertilizer_type"
    le_fert = encoders[target_fert]
    y_true_fert = le_fert.transform(df[target_fert])[test_idx]
    y_pred_fert = models[target_fert].predict(X_test)
    
    cm_fert = confusion_matrix(y_true_fert, y_pred_fert)
    sns.heatmap(cm_fert, annot=True, fmt="d", cmap="Blues", ax=ax1,
                xticklabels=le_fert.classes_, yticklabels=le_fert.classes_)
    ax1.set_title("Fertilizer Type Prediction", fontweight="bold", pad=15)
    ax1.set_xlabel("Predicted Class")
    ax1.set_ylabel("True Class")
    
    # Pesticide Needed Confusion Matrix
    target_pest = "pesticide_needed"
    y_true_pest = df[target_pest].values[test_idx]
    y_pred_pest = models[target_pest].predict(X_test)
    
    cm_pest = confusion_matrix(y_true_pest, y_pred_pest)
    labels_pest = ["Not Needed", "Needed"]
    sns.heatmap(cm_pest, annot=True, fmt="d", cmap="Greens", ax=ax2,
                xticklabels=labels_pest, yticklabels=labels_pest)
    ax2.set_title("Pesticide Needed Recommendation", fontweight="bold", pad=15)
    ax2.set_xlabel("Predicted Class")
    ax2.set_ylabel("True Class")
    
    plt.suptitle("AgriSmart AI Model Confusion Matrices", fontweight="bold", y=0.98)
    plt.tight_layout()
    cm_plot_path = os.path.join(RESULTS_DIR, "confusion_matrices.png")
    plt.savefig(cm_plot_path, dpi=300)
    plt.close()
    print(f"Saved confusion matrices plot to {cm_plot_path}")
    
    print("\nPlot generation completed successfully!")

if __name__ == "__main__":
    main()
