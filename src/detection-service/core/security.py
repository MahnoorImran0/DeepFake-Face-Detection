# detection-service/core/security.py
from fastapi import Header, HTTPException
from core.config import SERVICE_SECRET

async def verify_service_secret(x_service_secret: str = Header(...)):
    if x_service_secret != SERVICE_SECRET:
        raise HTTPException(status_code=403, detail="Invalid service credentials")