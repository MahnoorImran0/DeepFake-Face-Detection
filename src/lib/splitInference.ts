import type {
  FrameAnalysisResult,
  LocalDetectionResult,
  ManipulatedRegion,
  VideoMetadata,
} from "@/lib/localDetection";
import { safeJson } from "@/lib/safeJson";

const FRAME_COUNT = 30;
const CROP_SIZE = 256;
const FACE_SCALE = 1.3;
const ENCODER_URL = "/models/client_encoder.onnx";

type OrtModule = typeof import("onnxruntime-web");
type OrtSession = import("onnxruntime-web").InferenceSession;

let cachedSession: Promise<OrtSession> | null = null;
let cachedFaceDetector: Promise<{
  detect: (input: HTMLCanvasElement) => { detections?: Array<{ boundingBox?: { originX: number; originY: number; width: number; height: number } }> };
} | null> | null = null;

async function getEncoderSession(): Promise<{ ort: OrtModule; session: OrtSession }> {
  const gpu =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu
      : undefined;
  const hasWebGpu = Boolean(gpu && (await gpu.requestAdapter().catch(() => null)));

  const ort = (hasWebGpu
    ? await import("onnxruntime-web/webgpu")
    : await import("onnxruntime-web")) as OrtModule;

  ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
  if (!cachedSession) {
    cachedSession = (hasWebGpu
      ? ort.InferenceSession.create(ENCODER_URL, {
          executionProviders: ["webgpu", "wasm"],
        })
      : ort.InferenceSession.create(ENCODER_URL, {
          executionProviders: ["wasm"],
        })
    ).catch(() =>
      ort.InferenceSession.create(ENCODER_URL, {
        executionProviders: ["wasm"],
      })
    );
  }
  const session = await cachedSession;
  return { ort, session };
}

async function getFaceDetector() {
  if (!cachedFaceDetector) {
    const loader = (async () => {
      const origError = console.error;
      console.error = (...args: unknown[]) => {
        const msg = String(args[0] ?? "");
        if (msg.includes("TensorFlow Lite") || msg.includes("XNNPACK")) return;
        origError(...args);
      };
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
        );
        return await vision.FaceDetector.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
            delegate: "GPU",
          },
          runningMode: "IMAGE",
          minDetectionConfidence: 0.45,
        });
      } catch {
        return null;
      } finally {
        console.error = origError;
      }
    })();

    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 6000)
    );
    cachedFaceDetector = Promise.race([loader, timeout]);
  }
  return cachedFaceDetector;
}

export function preloadSplitInferenceModels(): void {
  void getEncoderSession().catch(() => {});
  void getFaceDetector().catch(() => {});
}

function float32ToFloat16Bits(val: number): number {
  const f32 = new Float32Array(1);
  const u32 = new Uint32Array(f32.buffer);
  f32[0] = val;
  const x = u32[0];
  const sign = (x >> 16) & 0x8000;
  let mantissa = x & 0x007fffff;
  let exp = ((x >> 23) & 0xff) - 127 + 15;
  if (exp <= 0) {
    if (exp < -10) return sign;
    mantissa = (mantissa | 0x00800000) >> (1 - exp);
    return sign | (mantissa >> 13);
  }
  if (exp >= 31) return sign | 0x7c00;
  return sign | (exp << 10) | (mantissa >> 13);
}

// 5-stop Inferno colormap approximation matching OpenCV COLORMAP_INFERNO
function infernoRgb(t: number): [number, number, number] {
  const stops: Array<[number, number, number, number]> = [
    [0.0, 0, 0, 4],
    [0.25, 87, 16, 110],
    [0.5, 188, 55, 84],
    [0.75, 249, 142, 9],
    [1.0, 252, 255, 164],
  ];
  const v = Math.max(0, Math.min(1, t));
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, r0, g0, b0] = stops[i];
    const [t1, r1, g1, b1] = stops[i + 1];
    if (v <= t1) {
      const f = (v - t0) / (t1 - t0);
      return [
        Math.round(r0 + (r1 - r0) * f),
        Math.round(g0 + (g1 - g0) * f),
        Math.round(b0 + (b1 - b0) * f),
      ];
    }
  }
  return [252, 255, 164];
}

function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  if (Math.abs(video.currentTime - timeSec) < 0.001) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, 3000);
    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      resolve();
    };
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
    video.addEventListener("seeked", onSeeked, { once: true });
    video.addEventListener("error", onError, { once: true });
    video.currentTime = timeSec;
  });
}

async function extractFaceCropsInMemory(
  file: File,
  onProgress: (pct: number) => void,
  signal?: AbortSignal
): Promise<{
  cropsRgba: ImageData[];
  metadata: VideoMetadata;
}> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;

  const cropCanvas = document.createElement("canvas");
  cropCanvas.width = CROP_SIZE;
  cropCanvas.height = CROP_SIZE;
  const cropCtx = cropCanvas.getContext("2d", { willReadFrequently: true });
  if (!cropCtx) throw new Error("Canvas 2D context unavailable");

  const detector = await getFaceDetector();

  try {
    if (video.readyState < 1) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Video metadata timeout")), 8000);
        video.onloadedmetadata = () => {
          clearTimeout(timer);
          resolve();
        };
        video.onerror = () => {
          clearTimeout(timer);
          reject(new Error("Could not decode video in browser"));
        };
      });
    }

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    const fps = 30;
    const sourceFrameCount = Math.max(FRAME_COUNT, Math.round(duration * fps));

    const cropsRgba: ImageData[] = [];
    let lastBox: { x: number; y: number; w: number; h: number } | null = null;

    const frameCanvas = document.createElement("canvas");
    frameCanvas.width = width;
    frameCanvas.height = height;
    const frameCtx = frameCanvas.getContext("2d");

    for (let i = 0; i < FRAME_COUNT; i++) {
      if (signal?.aborted) {
        throw new DOMException("Analysis cancelled", "AbortError");
      }
      const t = (i / Math.max(FRAME_COUNT - 1, 1)) * Math.max(duration - 0.05, 0);
      await seekVideo(video, t);

      let box: { x: number; y: number; w: number; h: number } | null = lastBox;
      if (detector && frameCtx) {
        frameCtx.drawImage(video, 0, 0, width, height);
        const origConsoleError = console.error;
        console.error = (...args: unknown[]) => {
          const msg = String(args[0] ?? "");
          if (msg.includes("TensorFlow Lite XNNPACK delegate")) return;
          origConsoleError(...args);
        };
        try {
          const res = detector.detect(frameCanvas);
          const dets = res?.detections ?? [];
          if (dets.length > 0) {
            const best = dets.reduce((a, b) => {
              const aa = (a.boundingBox?.width ?? 0) * (a.boundingBox?.height ?? 0);
              const bb = (b.boundingBox?.width ?? 0) * (b.boundingBox?.height ?? 0);
              return bb > aa ? b : a;
            });
            if (best.boundingBox) {
              box = {
                x: best.boundingBox.originX,
                y: best.boundingBox.originY,
                w: best.boundingBox.width,
                h: best.boundingBox.height,
              };
              lastBox = box;
            }
          }
        } catch {
          // Fall back to lastBox or centered square
        } finally {
          console.error = origConsoleError;
        }
      }

      let sx = 0;
      let sy = 0;
      let sSide = Math.min(width, height);
      if (box) {
        const cx = box.x + box.w / 2;
        const cy = box.y + box.h / 2;
        sSide = Math.max(box.w, box.h) * FACE_SCALE;
        sx = Math.max(0, Math.min(width - 1, cx - sSide / 2));
        sy = Math.max(0, Math.min(height - 1, cy - sSide / 2));
        sSide = Math.min(sSide, width - sx, height - sy);
      } else {
        sx = (width - sSide) / 2;
        sy = (height - sSide) / 2;
      }

      cropCtx.clearRect(0, 0, CROP_SIZE, CROP_SIZE);
      cropCtx.drawImage(video, sx, sy, sSide, sSide, 0, 0, CROP_SIZE, CROP_SIZE);
      cropsRgba.push(cropCtx.getImageData(0, 0, CROP_SIZE, CROP_SIZE));

      onProgress(10 + Math.round(((i + 1) / FRAME_COUNT) * 30));
    }

    frameCanvas.width = 0;
    frameCanvas.height = 0;

    return {
      cropsRgba,
      metadata: {
        fps,
        sourceFrameCount,
        framesGenerated: FRAME_COUNT,
        durationSec: Math.round(duration * 100) / 100,
        width,
        height,
        fileFormat: file.type || "video/mp4",
        fileSizeBytes: file.size,
      },
    };
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
    video.load();
    cropCanvas.width = 0;
    cropCanvas.height = 0;
  }
}

async function encodeLocalThumbnail(
  crop: ImageData,
  heatmapBase64?: string | null
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = CROP_SIZE;
  canvas.height = CROP_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  if (!heatmapBase64) {
    ctx.putImageData(crop, 0, 0);
  } else {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Failed to load heatmap mask"));
      img.src = `data:image/png;base64,${heatmapBase64}`;
    });

    const hmCanvas = document.createElement("canvas");
    hmCanvas.width = CROP_SIZE;
    hmCanvas.height = CROP_SIZE;
    const hmCtx = hmCanvas.getContext("2d");
    if (hmCtx) {
      hmCtx.drawImage(img, 0, 0, CROP_SIZE, CROP_SIZE);
      const hmData = hmCtx.getImageData(0, 0, CROP_SIZE, CROP_SIZE).data;
      const out = new ImageData(new Uint8ClampedArray(crop.data), CROP_SIZE, CROP_SIZE);
      for (let i = 0; i < out.data.length; i += 4) {
        const intensity = hmData[i] / 255;
        const [ir, ig, ib] = infernoRgb(intensity);
        out.data[i] = Math.round(out.data[i] * 0.55 + ir * 0.45);
        out.data[i + 1] = Math.round(out.data[i + 1] * 0.55 + ig * 0.45);
        out.data[i + 2] = Math.round(out.data[i + 2] * 0.55 + ib * 0.45);
      }
      ctx.putImageData(out, 0, 0);
      hmCanvas.width = 0;
      hmCanvas.height = 0;
    } else {
      ctx.putImageData(crop, 0, 0);
    }
  }

  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl.split(",")[1] || "";
}

export async function analyzeVideoSplitInference(
  file: File,
  modelVersion: string,
  onProgress: (pct: number) => void,
  signal?: AbortSignal
): Promise<LocalDetectionResult> {
  onProgress(5);
  const { cropsRgba, metadata } = await extractFaceCropsInMemory(
    file,
    onProgress,
    signal
  );

  const { ort, session } = await getEncoderSession();
  const totalFrames = cropsRgba.length;
  const featPerFrame = 56 * 32 * 32;
  const featFloat16 = new Uint16Array(totalFrames * featPerFrame);

  const batchSize = 5;
  for (let start = 0; start < totalFrames; start += batchSize) {
    if (signal?.aborted) {
      cropsRgba.length = 0;
      throw new DOMException("Analysis cancelled", "AbortError");
    }
    const end = Math.min(totalFrames, start + batchSize);
    const b = end - start;
    const nchw = new Float32Array(b * 3 * CROP_SIZE * CROP_SIZE);

    for (let bi = 0; bi < b; bi++) {
      const rgba = cropsRgba[start + bi].data;
      const frameOffset = bi * 3 * CROP_SIZE * CROP_SIZE;
      const planeSize = CROP_SIZE * CROP_SIZE;
      for (let p = 0; p < planeSize; p++) {
        const rgbaIdx = p * 4;
        nchw[frameOffset + p] = rgba[rgbaIdx] / 255.0;
        nchw[frameOffset + planeSize + p] = rgba[rgbaIdx + 1] / 255.0;
        nchw[frameOffset + 2 * planeSize + p] = rgba[rgbaIdx + 2] / 255.0;
      }
    }

    const inputTensor = new ort.Tensor("float32", nchw, [b, 3, CROP_SIZE, CROP_SIZE]);
    const outputs = await session.run({ input: inputTensor });
    const outTensor = outputs.features;
    const outData = outTensor.data as Float32Array;

    const dstOffset = start * featPerFrame;
    for (let j = 0; j < outData.length; j++) {
      featFloat16[dstOffset + j] = float32ToFloat16Bits(outData[j]);
    }

    inputTensor.dispose();
    outTensor.dispose();
    onProgress(40 + Math.round((end / totalFrames) * 35));
  }

  const formData = new FormData();
  formData.append(
    "features",
    new Blob([featFloat16.buffer], { type: "application/octet-stream" }),
    "features.f16"
  );
  formData.append("modelVersion", modelVersion);
  formData.append("frameCount", String(totalFrames));
  formData.append("dtype", "float16");
  formData.append("fps", String(metadata.fps));
  formData.append("sourceFrameCount", String(metadata.sourceFrameCount));
  formData.append("durationSec", String(metadata.durationSec));
  formData.append("width", String(metadata.width));
  formData.append("height", String(metadata.height));
  formData.append("fileSizeBytes", String(metadata.fileSizeBytes));
  formData.append("fileFormat", metadata.fileFormat);

  const res = await fetch("/api/detect/features", {
    method: "POST",
    body: formData,
    signal,
  });

  onProgress(88);

  const data = await safeJson(res);
  if (!res.ok) {
    throw new Error(data.message || data.detail || "Detection service failed");
  }

  const rawFrames: FrameAnalysisResult[] = Array.isArray(data.frameResults)
    ? data.frameResults
    : [];

  const frameResults: FrameAnalysisResult[] = await Promise.all(
    rawFrames.map(async (f, idx) => {
      const localCrop = cropsRgba[idx];
      const thumbnailBase64 = localCrop
        ? await encodeLocalThumbnail(localCrop, f.thumbnailBase64)
        : undefined;
      return {
        frameIndex: f.frameIndex,
        sourceFrameIndex: f.sourceFrameIndex,
        timestampSec: f.timestampSec,
        label: f.label,
        confidence: f.confidence,
        regions: (f.regions ?? []) as ManipulatedRegion[],
        thumbnailBase64,
      };
    })
  );

  // Clear local crop references immediately
  cropsRgba.length = 0;
  onProgress(100);

  return {
    id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    uploadedFileName: file.name,
    status: "completed",
    predictionResult: data.prediction,
    confidenceScore: data.confidence,
    framesProcessed: data.framesProcessed,
    processingTime: data.processingTime,
    createdAt: new Date().toISOString(),
    modelVersion: { version: data.modelVersion || modelVersion },
    frameResults,
    videoMetadata: data.videoMetadata ?? metadata,
  };
}
