# detection-service/core/model_registry.py
import os
import onnxruntime as ort
from core.config import MODEL_DIR

_loaded_models: dict[str, ort.InferenceSession] = {}

def get_model_session(version: str) -> ort.InferenceSession:
    if version in _loaded_models:
        return _loaded_models[version]

    model_path = os.path.join(MODEL_DIR, version, "model.onnx")
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Model version '{version}' not found at {model_path}")

    session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    _loaded_models[version] = session
    return session