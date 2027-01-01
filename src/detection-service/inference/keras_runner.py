import os
import importlib
import tempfile
import zipfile
from functools import lru_cache

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

from core.config import MODEL_DIR

MODEL_EXTENSIONS = (".keras", ".h5")


def resolve_model_path(version: str) -> str:
    version_dir = os.path.join(MODEL_DIR, version)
    for ext in MODEL_EXTENSIONS:
        candidate = os.path.join(version_dir, f"model{ext}")
        if os.path.exists(candidate):
            return candidate
    raise FileNotFoundError(
        f"No model file found for version '{version}'. "
        f"Place model.keras or model.h5 in {version_dir}"
    )


def _load_weights_into_model(model, model_path: str) -> None:
    if model_path.endswith(".keras"):
        with zipfile.ZipFile(model_path) as archive:
            weights_bytes = archive.read("model.weights.h5")
        tmp = tempfile.NamedTemporaryFile(suffix=".weights.h5", delete=False)
        try:
            tmp.write(weights_bytes)
            tmp.close()
            model.load_weights(tmp.name)
        finally:
            if os.path.exists(tmp.name):
                os.remove(tmp.name)
        return

    model.load_weights(model_path)


@lru_cache(maxsize=4)
def get_keras_model(version: str):
    from tensorflow.keras.models import load_model

    model_path = resolve_model_path(version)
    cnn_lstm = importlib.import_module("inference.cnn_lstm")
    custom_objects = getattr(cnn_lstm, "CUSTOM_OBJECTS", {}) or {}

    load_errors: list[str] = []

    for kwargs in (
        {"compile": False},
        {"compile": False, "safe_mode": False},
    ):
        try:
            return load_model(model_path, custom_objects=custom_objects, **kwargs)
        except Exception as exc:
            load_errors.append(str(exc))

    builder = getattr(cnn_lstm, "build_model", None)
    if callable(builder):
        try:
            model = builder()
            _load_weights_into_model(model, model_path)
            return model
        except Exception as exc:
            load_errors.append(str(exc))

    if model_path.endswith(".h5"):
        for builder_name in ("build_model", "create_model", "get_model"):
            builder = getattr(cnn_lstm, builder_name, None)
            if callable(builder):
                model = builder()
                model.load_weights(model_path)
                return model

    raise RuntimeError(
        "Could not load Keras model. "
        + " ".join(load_errors[-2:] if load_errors else ["Unknown error"])
    )


def process_video_frames(video_path: str):
    video_processor = importlib.import_module("inference.video_processor")

    for fn_name in ("process_video", "preprocess_video", "extract_frames", "prepare_frames"):
        fn = getattr(video_processor, fn_name, None)
        if callable(fn):
            return fn(video_path)

    raise RuntimeError(
        "video_processor.py must define one of: "
        "process_video, preprocess_video, extract_frames, prepare_frames"
    )


def run_keras_prediction(model, frames):
    import numpy as np

    arr = np.asarray(frames, dtype=np.float32)
    expected_ndim = len(model.input_shape) if getattr(model, "input_shape", None) else 5

    if expected_ndim == 4:
        if arr.ndim == 3:
            arr = np.expand_dims(arr, axis=0)
        elif arr.ndim == 5:
            arr = arr.reshape((-1,) + arr.shape[2:])
        pred = model.predict(arr, batch_size=8, verbose=0)
        score = float(np.mean(pred))
    else:
        if arr.ndim == 3:
            arr = np.expand_dims(arr, axis=0)
        elif arr.ndim == 4 and arr.shape[0] != 1:
            arr = np.expand_dims(arr, axis=0)
        pred = model.predict(arr, verbose=0)
        score = float(np.asarray(pred).reshape(-1)[0])

    label = "Deepfake" if score >= 0.5 else "Real"
    confidence = score if score >= 0.5 else 1.0 - score

    return label, round(confidence * 100, 2), score
