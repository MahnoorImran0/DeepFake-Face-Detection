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
from inference.pytorch_runner import (
    get_pytorch_model,
    pt_model_exists,
    run_pytorch_prediction_fast,
    run_pytorch_prediction_with_gradcam,
    run_pytorch_tail_from_features,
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


def _attach_thumbnails(
    frame_results_raw: list[dict],
    video_path: str | None = None,
    override_thumbnails: list[str] | None = None,
) -> list[FrameResult]:
    thumbnails: list[str] = override_thumbnails or []
    if not thumbnails and video_path and os.path.exists(video_path):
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
    if pt_model_exists(version):
        return True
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
    frames = process_video_frames(local_path)

    if frames is None:
        raise HTTPException(status_code=400, detail="No frames could be extracted from video")

    import numpy as np

    frame_count = int(np.asarray(frames).shape[0]) if hasattr(frames, "shape") else 1

    overlay_thumbnails: list[str] | None = None
    per_frame_scores: list[float] | None = None
    per_frame_regions: list[list[dict]] | None = None
    is_v1 = model_version.startswith("v1")
    is_v2 = model_version.startswith("v2")

    if pt_model_exists(model_version):
        pt_bundle = get_pytorch_model(model_version)
        if is_v1:
            (
                label,
                confidence,
                fake_score,
                overlay_thumbnails,
                per_frame_scores,
                per_frame_regions,
            ) = run_pytorch_prediction_fast(pt_bundle, frames, include_thumbnails=False)
        elif is_v2:
            (
                label,
                confidence,
                fake_score,
                overlay_thumbnails,
                per_frame_scores,
                per_frame_regions,
            ) = run_pytorch_prediction_fast(pt_bundle, frames, include_thumbnails=True)
        else:
            (
                label,
                confidence,
                fake_score,
                overlay_thumbnails,
                per_frame_scores,
                per_frame_regions,
            ) = run_pytorch_prediction_with_gradcam(pt_bundle, frames)
    else:
        model = get_keras_model(model_version)
        label, confidence, fake_score = run_keras_prediction(model, frames)

    metadata_raw = get_video_metadata(local_path, file_size_bytes, mime_type)

    if is_v1:
        frame_results = []
    else:
        frame_results_raw = analyze_frames(
            label,
            confidence,
            metadata_raw["fps"],
            metadata_raw["sourceFrameCount"],
            fake_score=fake_score,
            per_frame_scores=per_frame_scores,
            per_frame_regions=per_frame_regions,
        )
        frame_results = _attach_thumbnails(frame_results_raw, local_path, overlay_thumbnails)

    return PredictResponse(
        prediction=label,
        confidence=confidence,
        modelVersion=model_version,
        framesProcessed=frame_count,
        processingTime=round(time.time() - start, 2),
        frameResults=frame_results,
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


@router.post("/predict/features", response_model=PredictResponse)
async def predict_features(
    features: UploadFile = File(...),
    modelVersion: str = Form(default="v1.0"),
    frameCount: int = Form(default=30),
    dtype: str = Form(default="float16"),
    fps: float = Form(default=30.0),
    sourceFrameCount: int = Form(default=300),
    durationSec: float = Form(default=0.0),
    width: int = Form(default=0),
    height: int = Form(default=0),
    fileSizeBytes: int = Form(default=0),
    fileFormat: str = Form(default="video/mp4"),
):
    """Split-inference endpoint: receives only intermediate feature tensors in RAM (never video/faces)."""
    import numpy as np

    start = time.time()
    model_version = modelVersion or "v1.0"
    is_v1 = model_version.startswith("v1")
    is_v2 = model_version.startswith("v2")

    raw_bytes = await features.read()
    np_dtype = np.float16 if dtype == "float16" else np.float32
    expected_elems = frameCount * 56 * 32 * 32
    arr_flat = np.frombuffer(raw_bytes, dtype=np_dtype)
    if arr_flat.size != expected_elems:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid feature tensor size: expected {expected_elems}, got {arr_flat.size}",
        )

    feat_np = arr_flat.astype(np.float32).reshape((frameCount, 56, 32, 32))
    pt_bundle = get_pytorch_model(model_version)

    (
        label,
        confidence,
        fake_score,
        heatmaps_b64,
        per_frame_scores,
        per_frame_regions,
    ) = run_pytorch_tail_from_features(
        pt_bundle,
        feat_np,
        with_gradcam=(not is_v1 and not is_v2),
    )

    if is_v1:
        frame_results = []
    else:
        frame_results_raw = analyze_frames(
            label,
            confidence,
            fps,
            sourceFrameCount,
            fake_score=fake_score,
            per_frame_scores=per_frame_scores,
            per_frame_regions=per_frame_regions,
        )
        frame_results = [
            FrameResult(
                **frame,
                thumbnailBase64=(
                    heatmaps_b64[i]
                    if heatmaps_b64 is not None and i < len(heatmaps_b64)
                    else None
                ),
            )
            for i, frame in enumerate(frame_results_raw)
        ]

    return PredictResponse(
        prediction=label,
        confidence=confidence,
        modelVersion=model_version,
        framesProcessed=frameCount,
        processingTime=round(time.time() - start, 2),
        frameResults=frame_results,
        videoMetadata=VideoMetadata(
            fps=round(fps, 2),
            sourceFrameCount=sourceFrameCount,
            framesGenerated=frameCount,
            durationSec=round(durationSec, 2),
            width=width,
            height=height,
            fileFormat=fileFormat,
            fileSizeBytes=fileSizeBytes,
        ),
    )
