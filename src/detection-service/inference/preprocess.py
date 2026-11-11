# detection-service/inference/preprocess.py
import cv2
import numpy as np

INPUT_SIZE = (224, 224)

def preprocess_frame(frame: np.ndarray) -> np.ndarray:
    face = cv2.resize(frame, INPUT_SIZE)
    face = cv2.cvtColor(face, cv2.COLOR_BGR2RGB)
    face = face.astype(np.float32) / 255.0
    face = np.transpose(face, (2, 0, 1))  # HWC -> CHW
    return np.expand_dims(face, axis=0)   # add batch dim