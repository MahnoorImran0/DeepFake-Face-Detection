"""Native PyTorch (.pt) model loader, batched inference, and Grad-CAM++ overlays."""

from __future__ import annotations

import base64
import os
from functools import lru_cache

from core.config import MODEL_DIR

PT_EXTENSIONS = (".pt", ".pth")


def resolve_pt_model_path(version: str) -> str:
    version_dir = os.path.join(MODEL_DIR, version)
    for ext in PT_EXTENSIONS:
        candidate = os.path.join(version_dir, f"model{ext}")
        if os.path.exists(candidate):
            return candidate
    raise FileNotFoundError(
        f"No PyTorch model file found for version '{version}' in {version_dir}"
    )


def pt_model_exists(version: str) -> bool:
    try:
        resolve_pt_model_path(version)
        return True
    except FileNotFoundError:
        return False


@lru_cache(maxsize=4)
def get_pytorch_model(version: str):
    import torch
    from efficientnet_pytorch import EfficientNet

    model_path = resolve_pt_model_path(version)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    ckpt = torch.load(model_path, map_location="cpu", weights_only=False)

    if isinstance(ckpt, dict) and "model" in ckpt:
        backbone_name = str(ckpt.get("backbone", "efficientnet_b4")).replace("_", "-")
        num_classes = int(ckpt.get("num_classes", 2))
        image_size = int(ckpt.get("image_size", 256))
        sd = ckpt["model"]
        clean_sd = {k.replace("net.", "", 1): v for k, v in sd.items()}
        model = EfficientNet.from_name(
            backbone_name,
            num_classes=num_classes,
            image_size=image_size,
        )
        model.load_state_dict(clean_sd, strict=True)
    elif hasattr(ckpt, "eval"):
        model = ckpt
    else:
        raise RuntimeError(f"Unsupported PyTorch checkpoint format in {model_path}")

    model.to(device)
    model.eval()
    return model, device


def run_pytorch_prediction(model_bundle, frames, batch_size: int = 8):
    import numpy as np
    import torch

    model, device = model_bundle
    arr = np.asarray(frames, dtype=np.float32)
    if arr.ndim == 3:
        arr = np.expand_dims(arr, axis=0)
    elif arr.ndim == 5:
        arr = arr.reshape((-1,) + arr.shape[2:])

    # Convert NHWC [0, 1] -> NCHW [0, 1]
    nchw = np.transpose(arr, (0, 3, 1, 2))
    probs_list: list[np.ndarray] = []

    with torch.no_grad():
        for i in range(0, len(nchw), batch_size):
            batch = torch.from_numpy(nchw[i : i + batch_size]).to(device)
            logits = model(batch)
            if logits.ndim == 2 and logits.shape[1] >= 2:
                probs = torch.softmax(logits, dim=1)[:, 1]
            else:
                probs = torch.sigmoid(logits).reshape(-1)
            probs_list.append(probs.detach().cpu().numpy())

    all_probs = np.concatenate(probs_list, axis=0)
    score = float(np.mean(all_probs))
    label = "Deepfake" if score >= 0.5 else "Real"
    confidence = score if score >= 0.5 else 1.0 - score

    return label, round(confidence * 100, 2), score


def grad_cam_pp(activation, gradient):
    import torch

    grad2 = gradient * gradient
    grad3 = grad2 * gradient
    summed = activation.sum(dim=(1, 2), keepdim=True)
    denom = 2.0 * grad2 + summed * grad3
    denom = torch.where(denom.abs() > 1e-8, denom, torch.full_like(denom, 1e-8))
    alpha = grad2 / denom
    weights = (alpha * torch.relu(gradient)).sum(dim=(1, 2))
    return torch.relu((weights[:, None, None] * activation).sum(dim=0))


def predict_with_gradcam(net, crops_rgb_u8, device="cpu", chunk_size: int = 15):
    """
    crops_rgb_u8: numpy uint8 array [T, 256, 256, 3] in RGB (1.3x square face crops)
    Returns: (fake_prob, overlays_rgb [T, 256, 256, 3] uint8)
    """
    import cv2
    import numpy as np
    import torch
    import torch.nn.functional as F

    net.eval()
    net.zero_grad(set_to_none=True)
    x = torch.from_numpy(crops_rgb_u8).permute(0, 3, 1, 2).to(device).float() / 255.0
    stored = []

    def hook(_m, _in, out):
        out.retain_grad()
        stored.append(out)

    # Required for efficientnet_pytorch backward hooks
    net.set_swish(memory_efficient=False)
    handle = net._conv_head.register_forward_hook(hook)
    try:
        with torch.enable_grad():
            logits = torch.cat(
                [net(x[i : i + chunk_size]) for i in range(0, len(x), chunk_size)],
                dim=0,
            )
            score = (logits[:, 1] - logits[:, 0]).mean()
            score.backward()

        cams = []
        for chunk_act in stored:
            act = chunk_act.detach()
            grad = chunk_act.grad
            cams.extend(grad_cam_pp(act[t], grad[t]) for t in range(act.shape[0]))
        cams = torch.stack(cams, dim=0)
        up = F.interpolate(
            cams.unsqueeze(1), size=(256, 256), mode="bilinear", align_corners=False
        ).squeeze(1)
        peak = up.amax()
        if float(peak) > 0:
            up = up / peak
        heatmaps = up.detach().cpu().numpy()
        per_frame_probs = torch.softmax(logits.detach(), dim=-1)[:, 1].cpu().numpy()
        fake_prob = float(per_frame_probs.mean())
    finally:
        net.set_swish(memory_efficient=True)
        handle.remove()
        net.zero_grad(set_to_none=True)

    overlays = []
    for face_rgb, cam in zip(crops_rgb_u8, heatmaps):
        cam_u8 = np.uint8(np.clip(cam, 0.0, 1.0) * 255.0)
        color_bgr = cv2.applyColorMap(cam_u8, cv2.COLORMAP_INFERNO)
        color_rgb = cv2.cvtColor(color_bgr, cv2.COLOR_BGR2RGB)
        blended = cv2.addWeighted(face_rgb, 0.55, color_rgb, 0.45, 0)
        overlays.append(blended)

    return fake_prob, np.stack(overlays, axis=0), per_frame_probs, heatmaps


def _extract_cam_regions(
    cam,
    threshold: float = 0.45,
    max_regions: int = 3,
) -> list[dict]:
    import cv2
    import numpy as np

    h, w = cam.shape[:2]
    mask = (cam >= threshold).astype(np.uint8) * 255
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return []

    contours = sorted(contours, key=cv2.contourArea, reverse=True)
    regions: list[dict] = []
    for cnt in contours:
        x, y, bw, bh = cv2.boundingRect(cnt)
        if bw * bh < 120:
            continue
        cy = (y + bh / 2.0) / float(h)
        if cy < 0.42:
            label = "Eye / upper-face artifact"
        elif cy < 0.62:
            label = "Mid-face manipulation"
        else:
            label = "Mouth / jaw artifact"

        regions.append(
            {
                "x": round(x / float(w), 4),
                "y": round(y / float(h), 4),
                "width": round(bw / float(w), 4),
                "height": round(bh / float(h), 4),
                "label": label,
            }
        )
        if len(regions) >= max_regions:
            break

    return regions


def _encode_overlays_base64(overlays_rgb) -> list[str]:
    import cv2

    encoded: list[str] = []
    for overlay in overlays_rgb:
        bgr = cv2.cvtColor(overlay, cv2.COLOR_RGB2BGR)
        ok, buf = cv2.imencode(".jpg", bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
        if not ok:
            raise RuntimeError("Failed to encode Grad-CAM++ overlay")
        encoded.append(base64.b64encode(buf).decode("ascii"))
    return encoded


def run_pytorch_prediction_with_gradcam(model_bundle, frames, chunk_size: int = 15):
    import numpy as np

    model, device = model_bundle
    arr = np.asarray(frames, dtype=np.float32)
    if arr.ndim == 3:
        arr = np.expand_dims(arr, axis=0)
    elif arr.ndim == 5:
        arr = arr.reshape((-1,) + arr.shape[2:])

    crops_rgb_u8 = np.round(np.clip(arr, 0.0, 1.0) * 255.0).astype(np.uint8)
    fake_prob, overlays_rgb, per_frame_probs, heatmaps = predict_with_gradcam(
        model, crops_rgb_u8, device=str(device), chunk_size=chunk_size
    )
    label = "Deepfake" if fake_prob >= 0.5 else "Real"
    confidence = fake_prob if fake_prob >= 0.5 else 1.0 - fake_prob
    overlays_b64 = _encode_overlays_base64(overlays_rgb)
    per_frame_regions = [
        _extract_cam_regions(heatmaps[i]) if float(per_frame_probs[i]) >= 0.5 else []
        for i in range(len(per_frame_probs))
    ]

    return (
        label,
        round(confidence * 100, 2),
        fake_prob,
        overlays_b64,
        [float(p) for p in per_frame_probs],
        per_frame_regions,
    )


def run_pytorch_prediction_fast(model_bundle, frames, include_thumbnails: bool = False, batch_size: int = 8):
    import numpy as np
    import torch

    model, device = model_bundle
    arr = np.asarray(frames, dtype=np.float32)
    if arr.ndim == 3:
        arr = np.expand_dims(arr, axis=0)
    elif arr.ndim == 5:
        arr = arr.reshape((-1,) + arr.shape[2:])

    nchw = np.transpose(arr, (0, 3, 1, 2))
    probs_list: list[np.ndarray] = []

    with torch.no_grad():
        for i in range(0, len(nchw), batch_size):
            batch = torch.from_numpy(nchw[i : i + batch_size]).to(device)
            logits = model(batch)
            if logits.ndim == 2 and logits.shape[1] >= 2:
                probs = torch.softmax(logits, dim=1)[:, 1]
            else:
                probs = torch.sigmoid(logits).reshape(-1)
            probs_list.append(probs.detach().cpu().numpy())

    all_probs = np.concatenate(probs_list, axis=0)
    score = float(np.mean(all_probs))
    label = "Deepfake" if score >= 0.5 else "Real"
    confidence = score if score >= 0.5 else 1.0 - score

    thumbnails_b64: list[str] | None = None
    if include_thumbnails:
        crops_rgb_u8 = np.round(np.clip(arr, 0.0, 1.0) * 255.0).astype(np.uint8)
        thumbnails_b64 = _encode_overlays_base64(crops_rgb_u8)

    empty_regions = [[] for _ in range(len(all_probs))]
    return (
        label,
        round(confidence * 100, 2),
        score,
        thumbnails_b64,
        [float(p) for p in all_probs],
        empty_regions,
    )


SPLIT_BLOCK_END = 10


def _forward_tail(net, feat):
    x = feat
    for block in net._blocks[SPLIT_BLOCK_END:]:
        x = block(x)
    x = net._swish(net._bn1(net._conv_head(x)))
    x = net._avg_pooling(x)
    x = x.flatten(start_dim=1)
    x = net._dropout(x)
    return net._fc(x)


def _encode_heatmaps_base64(heatmaps_256) -> list[str]:
    import cv2
    import numpy as np

    encoded: list[str] = []
    for cam in heatmaps_256:
        small = cv2.resize(cam, (64, 64), interpolation=cv2.INTER_AREA)
        cam_u8 = np.uint8(np.clip(small, 0.0, 1.0) * 255.0)
        ok, buf = cv2.imencode(".png", cam_u8)
        if not ok:
            raise RuntimeError("Failed to encode heatmap mask")
        encoded.append(base64.b64encode(buf).decode("ascii"))
    return encoded


def run_pytorch_tail_from_features(
    model_bundle,
    feat_np,
    with_gradcam: bool = False,
    chunk_size: int = 15,
):
    import numpy as np
    import torch
    import torch.nn.functional as F

    net, device = model_bundle
    net.eval()
    x_feat = torch.from_numpy(np.asarray(feat_np, dtype=np.float32)).to(device)

    if not with_gradcam:
        probs_list: list[np.ndarray] = []
        with torch.no_grad():
            for i in range(0, len(x_feat), chunk_size):
                logits = _forward_tail(net, x_feat[i : i + chunk_size])
                probs = torch.softmax(logits, dim=-1)[:, 1]
                probs_list.append(probs.detach().cpu().numpy())

        per_frame_probs = np.concatenate(probs_list, axis=0)
        fake_prob = float(np.mean(per_frame_probs))
        label = "Deepfake" if fake_prob >= 0.5 else "Real"
        confidence = fake_prob if fake_prob >= 0.5 else 1.0 - fake_prob
        empty_regions = [[] for _ in range(len(per_frame_probs))]
        return (
            label,
            round(confidence * 100, 2),
            fake_prob,
            None,
            [float(p) for p in per_frame_probs],
            empty_regions,
        )

    net.zero_grad(set_to_none=True)
    stored = []

    def hook(_m, _in, out):
        out.retain_grad()
        stored.append(out)

    net.set_swish(memory_efficient=False)
    handle = net._conv_head.register_forward_hook(hook)
    try:
        with torch.enable_grad():
            logits = torch.cat(
                [
                    _forward_tail(net, x_feat[i : i + chunk_size])
                    for i in range(0, len(x_feat), chunk_size)
                ],
                dim=0,
            )
            score = (logits[:, 1] - logits[:, 0]).mean()
            score.backward()

        cams = []
        for chunk_act in stored:
            act = chunk_act.detach()
            grad = chunk_act.grad
            cams.extend(grad_cam_pp(act[t], grad[t]) for t in range(act.shape[0]))
        cams = torch.stack(cams, dim=0)
        up = F.interpolate(
            cams.unsqueeze(1), size=(256, 256), mode="bilinear", align_corners=False
        ).squeeze(1)
        peak = up.amax()
        if float(peak) > 0:
            up = up / peak
        heatmaps = up.detach().cpu().numpy()
        per_frame_probs = torch.softmax(logits.detach(), dim=-1)[:, 1].cpu().numpy()
        fake_prob = float(per_frame_probs.mean())
    finally:
        net.set_swish(memory_efficient=True)
        handle.remove()
        net.zero_grad(set_to_none=True)

    label = "Deepfake" if fake_prob >= 0.5 else "Real"
    confidence = fake_prob if fake_prob >= 0.5 else 1.0 - fake_prob
    heatmaps_b64 = _encode_heatmaps_base64(heatmaps)
    per_frame_regions = [
        _extract_cam_regions(heatmaps[i]) if float(per_frame_probs[i]) >= 0.5 else []
        for i in range(len(per_frame_probs))
    ]

    return (
        label,
        round(confidence * 100, 2),
        fake_prob,
        heatmaps_b64,
        [float(p) for p in per_frame_probs],
        per_frame_regions,
    )
