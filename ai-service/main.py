from fastapi import FastAPI
from fastapi.responses import JSONResponse

app=FastAPI(title="AgriVet AI Disease Detection")

unavailable_response={
    "success":False,
    "code":"DISEASE_MODEL_UNAVAILABLE",
    "message":"No validated veterinary disease-detection model is configured."
}

@app.get("/health")
def health():
    return JSONResponse(status_code=503,content={
        "status":"unavailable",
        "imageModelLoaded":False,
        "demoMode":False
    })

@app.post("/assess")
def assess():
    return JSONResponse(status_code=503,content=unavailable_response)
