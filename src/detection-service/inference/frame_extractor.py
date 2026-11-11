# detection-service/inference/frame_extractor.py
import cv2
import numpy as np
from core.config import FRAME_SAMPLE_RATE

def extract_frames(video_path: str, sample_rate: int = FRAME_SAMPLE_RATE) -> list[np.ndarray]:
    cap = cv2.VideoCapture(video_path)
    frames = []
    idx = 0

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if idx % sample_rate == 0:
            frames.append(frame)
        idx += 1

    cap.release()
    return frames