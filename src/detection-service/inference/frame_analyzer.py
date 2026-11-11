"""Per-frame analysis with hardcoded manipulated regions (demo)."""

from __future__ import annotations

import math

FRAME_COUNT = 30

_FACE_REGION = {
    "x": 0.32,
    "y": 0.18,
    "width": 0.36,
    "height": 0.52,
    "label": "Face manipulation",
}

_MOUTH_REGION = {
    "x": 0.38,
    "y": 0.55,
    "width": 0.24,
    "height": 0.18,
    "label": "Lip-sync artifact",
}


def _sample_indices(total: int, count: int) -> list[int]:
    if total <= 0:
        return list(range(count))
    if total <= count:
        return list(range(total)) + [total - 1] * (count - total)
    step = total / count
    return [min(int(i * step), total - 1) for i in range(count)]


def _video_fake_score(video_prediction: str, video_confidence: float) -> float:
    """Recover raw 0–1 fake-ness score from the displayed winning-class confidence."""
    pct = video_confidence / 100.0
    if video_prediction == "Deepfake":
        return pct
    return 1.0 - pct


def _frame_fake_score(video_fake_score: float, frame_index: int) -> float:
    """Derive a per-frame fake score that varies around the video-level score."""
    wave = 0.18 * math.sin(frame_index * 1.15 + 0.4)
    step = 0.06 * ((frame_index % 6) - 2.5) / 2.5
    return max(0.0, min(1.0, video_fake_score + wave + step))


def _label_and_confidence(frame_fake_score: float) -> tuple[str, float]:
    if frame_fake_score >= 0.5:
        return "Deepfake", round(frame_fake_score * 100, 1)
    return "Real", round((1.0 - frame_fake_score) * 100, 1)


def analyze_frames(
    video_prediction: str,
    video_confidence: float,
    fps: float,
    source_frame_count: int,
    fake_score: float | None = None,
) -> list[dict]:
    """
    Produce per-frame real/fake labels aligned with the video-level model score.
    Each frame gets a slightly different fake probability; labels and confidence
    use the same >=0.5 rule as the overall video result.
    """
    video_fake = fake_score if fake_score is not None else _video_fake_score(
        video_prediction, video_confidence
    )
    indices = _sample_indices(max(source_frame_count, 1), FRAME_COUNT)
    results: list[dict] = []

    for i, source_index in enumerate(indices):
        timestamp_sec = round(source_index / fps, 2) if fps > 0 else 0.0
        frame_fake = _frame_fake_score(video_fake, i)
        label, confidence = _label_and_confidence(frame_fake)

        regions: list[dict] = []
        if label == "Deepfake":
            regions = [_FACE_REGION, _MOUTH_REGION] if i % 2 == 0 else [_FACE_REGION]

        results.append(
            {
                "frameIndex": i,
                "sourceFrameIndex": source_index,
                "timestampSec": timestamp_sec,
                "label": label,
                "confidence": confidence,
                "regions": regions,
            }
        )

    return results
