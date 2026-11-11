from fastapi import FastAPI
from routers.health import router as health_router
from routers.predict import router as predict_router

app = FastAPI()

app.include_router(health_router)
app.include_router(predict_router)


@app.get("/")
def home():
    return {"message": "DeepFake Detection Service is running"}