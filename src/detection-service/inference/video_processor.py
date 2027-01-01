"""Extract 1.3x RGB face crops for the EfficientNet-B4 model (30 x 256 x 256 x 3)."""

import base64
import os

import cv2
import numpy as np

FRAME_COUNT = 30
FRAME_SIZE = (256, 256)
PREVIEW_SIZE = (320, 180)
FACE_CROP_SCALE = 1.3

def _load_face_cascade():
    cascade_cls = getattr(cv2, "CascadeClassifier", None)
    data_mod = getattr(cv2, "data", None)
    if cascade_cls is None or data_mod is None or not hasattr(data_mod, "haarcascades"):
        return None
    path = os.path.join(data_mod.haarcascades, "haarcascade_frontalface_default.xml")
    if not os.path.exists(path):
        return None
    cascade = cascade_cls(path)
    return None if cascade.empty() else cascade


_FACE_CASCADE = _load_face_cascade()


def _crop_face_square(
    bgr_frame: np.ndarray,
    last_box: tuple[int, int, int, int] | None,
) -> tuple[np.ndarray, tuple[int, int, int, int] | None]:
    img_h, img_w = bgr_frame.shape[:2]
    rgb = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)

    box = last_box
    if _FACE_CASCADE is not None:
        gray = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2GRAY)
        faces = _FACE_CASCADE.detectMultiScale(
            gray,
            scaleFactor=1.1,
            minNeighbors=5,
            minSize=(40, 40),
        )
        if len(faces) > 0:
            x, y, w, h = max(faces, key=lambda f: int(f[2]) * int(f[3]))
            box = (int(x), int(y), int(w), int(h))

    if box is not None:
        x, y, w, h = box
        cx = x + w / 2.0
        cy = y + h / 2.0
        side = max(w, h) * FACE_CROP_SCALE
        x1 = max(0, int(round(cx - side / 2.0)))
        y1 = max(0, int(round(cy - side / 2.0)))
        x2 = min(img_w, int(round(cx + side / 2.0)))
        y2 = min(img_h, int(round(cy + side / 2.0)))
        if x2 > x1 and y2 > y1:
            return rgb[y1:y2, x1:x2], box

    # Fallback: centered square crop if no face detected
    side = min(img_h, img_w)
    x1 = (img_w - side) // 2
    y1 = (img_h - side) // 2
    return rgb[y1 : y1 + side, x1 : x1 + side], last_box


def _sample_indices(total: int, count: int) -> list[int]:
    if total <= 0:
        return list(range(count))
    if total <= count:
        return list(range(total)) + [total - 1] * (count - total)
    step = total / count
    return [min(int(i * step), total - 1) for i in range(count)]


def process_video(video_path: str) -> np.ndarray:
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video: {video_path}")

    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
    target_indices = set(_sample_indices(max(total, 1), FRAME_COUNT))

    frames: list[np.ndarray] = []
    last_box: tuple[int, int, int, int] | None = None
    idx = 0
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if idx in target_indices:
            crop_rgb, last_box = _crop_face_square(frame, last_box)
            resized = cv2.resize(crop_rgb, FRAME_SIZE)
            frames.append(resized.astype(np.float32) / 255.0)
        idx += 1

    cap.release()

    if not frames:
        raise RuntimeError("No frames could be extracted from video.")

    while len(frames) < FRAME_COUNT:
        frames.append(frames[-1].copy())

    return np.stack(frames[:FRAME_COUNT], axis=0)


def get_video_metadata(
    video_path: str,
    file_size_bytes: int | None = None,
    mime_type: str | None = None,
) -> dict:
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video: {video_path}")

    fps = float(cap.get(cv2.CAP_PROP_FPS)) or 0.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 0
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 0
    cap.release()

    duration_sec = round(total / fps, 2) if fps > 0 and total > 0 else 0.0
    ext = os.path.splitext(video_path)[1].lstrip(".").lower() or "mp4"
    file_format = mime_type or f"video/{ext}"

    if file_size_bytes is None and os.path.exists(video_path):
        file_size_bytes = os.path.getsize(video_path)

    return {
        "fps": round(fps, 2),
        "sourceFrameCount": total,
        "framesGenerated": FRAME_COUNT,
        "durationSec": duration_sec,
        "width": width,
        "height": height,
        "fileFormat": file_format,
        "fileSizeBytes": file_size_bytes or 0,
    }


def _encode_thumbnail(bgr_frame: np.ndarray, size: tuple[int, int] = PREVIEW_SIZE) -> str:
    thumb = cv2.resize(bgr_frame, size)
    ok, buf = cv2.imencode(".jpg", thumb, [int(cv2.IMWRITE_JPEG_QUALITY), 72])
    if not ok:
        raise RuntimeError("Failed to encode frame thumbnail")
    return base64.b64encode(buf).decode("ascii")


def extract_frame_thumbnails(video_path: str) -> list[str]:
    """Return base64 JPEG previews for each sampled frame (aligned with model input)."""
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video: {video_path}")

    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
    ordered_indices = _sample_indices(max(total, 1), FRAME_COUNT)
    target_set = set(ordered_indices)
    collected: dict[int, np.ndarray] = {}

    idx = 0
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if idx in target_set:
            collected[idx] = frame
        idx += 1

    cap.release()

    if not collected:
        raise RuntimeError("No frames could be extracted for thumbnails.")

    fallback = next(iter(collected.values()))
    thumbnails: list[str] = []
    for source_idx in ordered_indices:
        bgr = collected.get(source_idx, fallback)
        thumbnails.append(_encode_thumbnail(bgr))

    return thumbnails[:FRAME_COUNT]


def placeholder_thumbnail(frame_index: int, label: str) -> str:
    """Fallback preview when the video file is unavailable (mock mode)."""
    img = np.zeros((PREVIEW_SIZE[1], PREVIEW_SIZE[0], 3), dtype=np.uint8)
    color = (48, 48, 96) if label == "Deepfake" else (48, 96, 48)
    img[:] = color
    cv2.putText(
        img,
        f"F{frame_index + 1}",
        (PREVIEW_SIZE[0] // 2 - 28, PREVIEW_SIZE[1] // 2 + 8),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.9,
        (220, 220, 220),
        2,
        cv2.LINE_AA,
    )
    return _encode_thumbnail(img, PREVIEW_SIZE)
