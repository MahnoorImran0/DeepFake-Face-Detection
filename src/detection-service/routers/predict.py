# detection-service/routers/predict.py

import hashlib
import os
import time

import requests
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from core.config import MOCK_MODE, TMP_DIR
from core.security import verify_service_secret
from inference.frame_analyzer import analyze_frames
from inference.keras_runner import (
    get_keras_model,
    process_video_frames,
    resolve_model_path,
    run_keras_prediction,
)
from inference.video_processor import extract_frame_thumbnails, get_video_metadata, placeholder_thumbnail

router = APIRouter()


class PredictRequest(BaseModel):
    fileUrl: str
    modelVersion: str


class ManipulatedRegion(BaseModel):
    x: float
    y: float
    width: float
    height: float
    label: str


class FrameResult(BaseModel):
    frameIndex: int
    sourceFrameIndex: int
    timestampSec: float
    label: str
    confidence: float
    regions: list[ManipulatedRegion] = []
    thumbnailBase64: str | None = None


class VideoMetadata(BaseModel):
    fps: float
    sourceFrameCount: int
    framesGenerated: int
    durationSec: float
    width: int
    height: int
    fileFormat: str
    fileSizeBytes: int


class PredictResponse(BaseModel):
    prediction: str
    confidence: float
    modelVersion: str
    framesProcessed: int
    processingTime: float
    frameResults: list[FrameResult] = []
    videoMetadata: VideoMetadata | None = None


def _attach_thumbnails(frame_results_raw: list[dict], video_path: str | None = None) -> list[FrameResult]:
    thumbnails: list[str] = []
    if video_path and os.path.exists(video_path):
        try:
            thumbnails = extract_frame_thumbnails(video_path)
        except Exception:
            thumbnails = []

    results: list[FrameResult] = []
    for i, frame in enumerate(frame_results_raw):
        thumb = thumbnails[i] if i < len(thumbnails) else None
        if thumb is None:
            thumb = placeholder_thumbnail(frame["frameIndex"], frame["label"])
        results.append(FrameResult(**frame, thumbnailBase64=thumb))
    return results


def _mock_frame_results(
    prediction: str,
    confidence: float,
    video_path: str | None = None,
    fake_score: float | None = None,
) -> list[FrameResult]:
    fs = fake_score if fake_score is not None else (
        confidence / 100.0 if prediction == "Deepfake" else 1.0 - confidence / 100.0
    )
    frames = analyze_frames(prediction, confidence, fps=30.0, source_frame_count=300, fake_score=fs)
    return _attach_thumbnails(frames, video_path)


def _mock_metadata(file_size: int = 0, mime_type: str = "video/mp4") -> VideoMetadata:
    return VideoMetadata(
        fps=30.0,
        sourceFrameCount=300,
        framesGenerated=30,
        durationSec=10.0,
        width=1920,
        height=1080,
        fileFormat=mime_type,
        fileSizeBytes=file_size,
    )


def mock_prediction(
    file_url: str,
    model_version: str,
    start: float,
    file_size: int = 0,
    mime_type: str = "video/mp4",
    video_path: str | None = None,
) -> PredictResponse:
    digest = hashlib.md5(file_url.encode()).hexdigest()
    score = int(digest[:8], 16)
    is_real = score % 2 == 0
    confidence = 75 + (score % 20)
    prediction = "Real" if is_real else "Deepfake"
    fake_score = (1.0 - confidence / 100.0) if is_real else confidence / 100.0

    return PredictResponse(
        prediction=prediction,
        confidence=round(confidence, 2),
        modelVersion=model_version,
        framesProcessed=30,
        processingTime=round(time.time() - start, 2),
        frameResults=_mock_frame_results(prediction, confidence, video_path, fake_score),
        videoMetadata=_mock_metadata(file_size, mime_type),
    )


def _keras_model_exists(version: str) -> bool:
    try:
        resolve_model_path(version)
        return True
    except FileNotFoundError:
        return False


def _run_keras_pipeline(
    local_path: str,
    model_version: str,
    start: float,
    file_size_bytes: int | None = None,
    mime_type: str | None = None,
) -> PredictResponse:
    model = get_keras_model(model_version)
    frames = process_video_frames(local_path)

    if frames is None:
        raise HTTPException(status_code=400, detail="No frames could be extracted from video")

    import numpy as np

    frame_count = int(np.asarray(frames).shape[0]) if hasattr(frames, "shape") else 1
    label, confidence, fake_score = run_keras_prediction(model, frames)

    metadata_raw = get_video_metadata(local_path, file_size_bytes, mime_type)
    frame_results_raw = analyze_frames(
        label,
        confidence,
        metadata_raw["fps"],
        metadata_raw["sourceFrameCount"],
        fake_score=fake_score,
    )

    return PredictResponse(
        prediction=label,
        confidence=confidence,
        modelVersion=model_version,
        framesProcessed=frame_count,
        processingTime=round(time.time() - start, 2),
        frameResults=_attach_thumbnails(frame_results_raw, local_path),
        videoMetadata=VideoMetadata(**metadata_raw),
    )


@router.post("/predict", response_model=PredictResponse, dependencies=[Depends(verify_service_secret)])
async def predict(req: PredictRequest):
    start = time.time()
    model_version = req.modelVersion or "v1.0"

    if MOCK_MODE and not _keras_model_exists(model_version):
        return mock_prediction(req.fileUrl, model_version, start)

    os.makedirs(TMP_DIR, exist_ok=True)
    local_path = os.path.join(TMP_DIR, f"{int(start)}_input.mp4")

    try:
        resp = requests.get(req.fileUrl, timeout=120)
        resp.raise_for_status()
        with open(local_path, "wb") as f:
            f.write(resp.content)

        return _run_keras_pipeline(
            local_path,
            model_version,
            start,
            file_size_bytes=len(resp.content),
            mime_type=resp.headers.get("content-type"),
        )
    except FileNotFoundError as e:
        if MOCK_MODE:
            return mock_prediction(req.fileUrl, model_version, start)
        raise HTTPException(status_code=400, detail=str(e))
    finally:
        if os.path.exists(local_path):
            os.remove(local_path)


@router.post("/predict/upload", response_model=PredictResponse)
async def predict_upload(
    file: UploadFile = File(...),
    modelVersion: str = Form(default="v1.0"),
):
    """Local dashboard endpoint — video stays on your machine, processed by this Python service."""
    start = time.time()
    model_version = modelVersion or "v1.0"
    mime_type = file.content_type or "video/mp4"

    if MOCK_MODE and not _keras_model_exists(model_version):
        content = await file.read()
        os.makedirs(TMP_DIR, exist_ok=True)
        ext = os.path.splitext(file.filename or "video.mp4")[1] or ".mp4"
        mock_path = os.path.join(TMP_DIR, f"{int(start)}_mock{ext}")
        try:
            with open(mock_path, "wb") as f:
                f.write(content)
            return mock_prediction(
                file.filename or "local",
                model_version,
                start,
                file_size=len(content),
                mime_type=mime_type,
                video_path=mock_path,
            )
        finally:
            if os.path.exists(mock_path):
                os.remove(mock_path)

    os.makedirs(TMP_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "video.mp4")[1] or ".mp4"
    local_path = os.path.join(TMP_DIR, f"{int(start)}_upload{ext}")
    content = b""

    try:
        content = await file.read()
        with open(local_path, "wb") as f:
            f.write(content)

        return _run_keras_pipeline(
            local_path,
            model_version,
            start,
            file_size_bytes=len(content),
            mime_type=mime_type,
        )
    except FileNotFoundError as e:
        if MOCK_MODE:
            return mock_prediction(
                file.filename or "local",
                model_version,
                start,
                file_size=len(content),
                mime_type=mime_type,
            )
        raise HTTPException(status_code=400, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if os.path.exists(local_path):
            os.remove(local_path)
