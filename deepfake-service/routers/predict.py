from fastapi import APIRouter, UploadFile, File
import tempfile
import os
import cv2
import numpy as np
import tensorflow as tf

from model_loader import model

router = APIRouter()


@router.post("/predict/upload")
async def upload_video(file: UploadFile = File(...)):

    video_bytes = await file.read()

    with tempfile.NamedTemporaryFile(delete=False, suffix=".mp4") as temp_video:
        temp_video.write(video_bytes)
        temp_video_path = temp_video.name

    video = cv2.VideoCapture(temp_video_path)

    if not video.isOpened():
        os.remove(temp_video_path)
        return {"error": "Could not open video"}

    fps = video.get(cv2.CAP_PROP_FPS)
    frame_count = int(video.get(cv2.CAP_PROP_FRAME_COUNT))

    if frame_count < 1:
        video.release()
        os.remove(temp_video_path)
        return {"error": "Video contains no frames"}

    frame_positions = np.linspace(
        0,
        frame_count - 1,
        30,
        dtype=int
    )

    frames = []

    for position in frame_positions:

        video.set(cv2.CAP_PROP_POS_FRAMES, position)

        success, frame = video.read()

        if success:
            frame = cv2.resize(frame, (224, 224))
            frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            frames.append(frame)

    video.release()
    os.remove(temp_video_path)

    if len(frames) != 30:
        return {
            "error": "Could not extract all 30 required frames",
            "frames_extracted": len(frames)
        }

    # Convert frames to model input
    frames = np.array(frames, dtype=np.float32)

    # InceptionV3 preprocessing
    frames = frames / 255.0

    # Add batch dimension
    input_data = np.expand_dims(frames, axis=0)

    # Run prediction
    prediction = model.predict(input_data, verbose=0)

    probability = float(prediction[0][0])

    label = "Fake" if probability >= 0.5 else "Real"

    return {
        "filename": file.filename,
        "fps": fps,
        "frame_count": frame_count,
        "frames_extracted": len(frames),
        "prediction": label,
        "fake_probability": probability,
        "real_probability": 1.0 - probability
    }