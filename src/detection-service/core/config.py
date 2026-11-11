# detection-service/core/config.py
import os

SERVICE_SECRET = os.getenv("DETECTION_SERVICE_SECRET", "dev-secret")
MODEL_DIR = os.getenv("MODEL_DIR", "./models")
TMP_DIR = os.getenv("TMP_DIR", "./tmp")
FRAME_SAMPLE_RATE = 10
MOCK_MODE = os.getenv("MOCK_MODE", "false").lower() == "true"