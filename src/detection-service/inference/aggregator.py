# detection-service/inference/aggregator.py
import numpy as np

def aggregate_predictions(frame_scores: list[float]) -> tuple[str, float]:
    """
    Aggregates per-frame fake-probability scores into a final prediction.
    Returns (label, confidence_percent).
    """
    if not frame_scores:
        raise ValueError("No frames processed")

    avg_score = float(np.mean(frame_scores))
    is_fake = avg_score >= 0.5

    label = "Deepfake" if is_fake else "Real"
    confidence = avg_score * 100 if is_fake else (1 - avg_score) * 100
    return label, round(confidence, 2)