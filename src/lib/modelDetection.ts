import type {
  FrameAnalysisResult,
  LocalDetectionResult,
  ManipulatedRegion,
  VideoMetadata,
} from "@/lib/localDetection";
import { safeJson } from "@/lib/safeJson";
import { analyzeVideoSplitInference } from "@/lib/splitInference";

export async function analyzeVideoWithModel(
  file: File,
  modelVersion: string,
  onProgress: (pct: number) => void,
  signal?: AbortSignal
): Promise<LocalDetectionResult> {
  // Primary privacy-preserving path: split inference (video stays in browser, only features sent)
  try {
    return await analyzeVideoSplitInference(file, modelVersion, onProgress, signal);
  } catch (splitErr) {
    if (splitErr instanceof DOMException && splitErr.name === "AbortError") {
      throw splitErr;
    }
    console.warn("[SplitInference] Falling back to local upload:", splitErr);
  }

  onProgress(10);

  const formData = new FormData();
  formData.append("file", file);
  formData.append("modelVersion", modelVersion);

  onProgress(30);

  let res: Response;
  try {
    res = await fetch("/api/detect/upload", {
      method: "POST",
      body: formData,
      signal,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    throw new Error(
      msg.includes("fetch")
        ? "Could not reach the detection service. Run npm run detection-service in a separate terminal."
        : msg
    );
  }

  onProgress(80);

  const data = await safeJson(res);
  if (!res.ok) {
    throw new Error(data.message || data.detail || "Detection service failed");
  }

  onProgress(100);

  const frameResults: FrameAnalysisResult[] = Array.isArray(data.frameResults)
    ? data.frameResults.map((f: FrameAnalysisResult) => ({
        frameIndex: f.frameIndex,
        sourceFrameIndex: f.sourceFrameIndex,
        timestampSec: f.timestampSec,
        label: f.label,
        confidence: f.confidence,
        regions: (f.regions ?? []) as ManipulatedRegion[],
        thumbnailBase64: f.thumbnailBase64,
      }))
    : [];

  const videoMetadata: VideoMetadata | undefined = data.videoMetadata
    ? {
        fps: data.videoMetadata.fps,
        sourceFrameCount: data.videoMetadata.sourceFrameCount,
        framesGenerated: data.videoMetadata.framesGenerated,
        durationSec: data.videoMetadata.durationSec,
        width: data.videoMetadata.width,
        height: data.videoMetadata.height,
        fileFormat: data.videoMetadata.fileFormat,
        fileSizeBytes: data.videoMetadata.fileSizeBytes ?? file.size,
      }
    : {
        fps: 0,
        sourceFrameCount: 0,
        framesGenerated: data.framesProcessed ?? 0,
        durationSec: 0,
        width: 0,
        height: 0,
        fileFormat: file.type || "video/mp4",
        fileSizeBytes: file.size,
      };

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
    videoMetadata,
  };
}
