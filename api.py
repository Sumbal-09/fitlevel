import joblib, pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="FitLevel API")
model = joblib.load("model.joblib")

class Person(BaseModel):
    age: int = Field(ge=18, le=60)
    bmi: float = Field(ge=16, le=40)
    workout_days: int = Field(ge=0, le=7)
    pushups: int = Field(ge=0, le=60)
    resting_hr: int = Field(ge=48, le=105)

@app.get("/")
def health():
    return {"status": "ok"}

@app.post("/predict")
def predict(p: Person):
    probs = model.predict_proba(pd.DataFrame([p.model_dump()]))[0]
    i = probs.argmax()
    return {"level": str(model.classes_[i]), "confidence": round(float(probs[i]), 3)}
