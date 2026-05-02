from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import joblib
import pandas as pd

app = FastAPI()

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

EXCHANGE_RATE = 17000

# load model
data = joblib.load("model.pkl")
model = data['model']
columns = data['columns']
threshold = data.get('threshold', 0.55)

@app.get("/")
def root():
    return {"message": "API jalan"}

@app.post("/predict")
def predict(input_data: dict):

    # ✅ 1. Convert Rupiah → USD
    if "adr" in input_data and input_data["adr"] > 0:
        input_data["adr"] = input_data["adr"] / EXCHANGE_RATE

    # ✅ 2. Hitung cancel_rate (TIDAK BERGANTUNG ADR)
    if "previous_cancellations" in input_data and "previous_bookings_not_canceled" in input_data:
        cancel = input_data["previous_cancellations"]
        success = input_data["previous_bookings_not_canceled"]

        input_data["cancel_rate"] = cancel / (cancel + success + 1)

    # ✅ 3. Dataframe
    df = pd.DataFrame([input_data])
    df = pd.get_dummies(df)
    df = df.reindex(columns=columns, fill_value=0)

    # ✅ 4. Predict
    prob = float(model.predict_proba(df)[0][1])
    
    prob_percent = round(prob * 100, 2)

    # ✅ 5. Risk mapping
    if prob >= 0.7:
        risk = "High"
    elif prob >= 0.45:
        risk = "Medium"
    else:
        risk = "Low"

    return {
        "prediction": "Cancel" if prob > threshold else "Not Cancel",
        "probability": prob_percent,
        "risk_level": risk
    }