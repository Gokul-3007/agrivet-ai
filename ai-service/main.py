from fastapi import FastAPI
from pydantic import BaseModel
from typing import List, Optional

app=FastAPI(title="AgriVet AI Triage Service")

class Assessment(BaseModel):
    animalId: Optional[str]=None
    species: Optional[str]=None
    symptoms: List[str]=[]
    temperature: Optional[float]=None
    heartRate: Optional[float]=None

@app.get("/health")
def health():
    return {"status":"running","imageModelLoaded":False,"demoMode":True}

@app.post("/assess")
def assess(data:Assessment):
    critical=bool(set(data.symptoms)&{"Breathing difficulty","Abnormal behaviour","Mouth lesions"}) or (data.temperature is not None and data.temperature>=40.5)
    return {
        "possibleConditions":["Veterinary examination required"],
        "riskLevel":"Critical" if critical else "Moderate",
        "reasoning":"No validated image model or disease dataset is available. This is conservative, rule-based triage.",
        "missingInformation":["Clinical examination","Relevant disease history"],
        "recommendedNextSteps":["Contact a qualified veterinarian","Monitor and document symptoms"],
        "veterinaryConsultation":True,
        "preliminary":True,
        "imageClassificationAvailable":False
    }
