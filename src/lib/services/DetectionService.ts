import { DetectionRepository } from "@/lib/repositories/DetectionRepository";
import { ModelService } from "./ModelService";
import { queue } from "@/lib/queue/InMemoryQueue";
import { getDetectionServiceUrl } from "@/lib/detectionServiceUrl";
import { safeJson } from "@/lib/safeJson";

type AccountRole = "admin" | "user";

const DETECTION_SERVICE_SECRET =
  process.env.DETECTION_SERVICE_SECRET || "dev-secret";
const FORCE_MOCK = process.env.DETECTION_SERVICE_USE_MOCK === "true";

function mockPrediction(fileUrl: string, modelVersion: string) {
  const hash = fileUrl.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const isReal = hash % 2 === 0;
  return {
    prediction: isReal ? "Real" : "Deepfake",
    confidence: 0.75 + (hash % 20) / 100,
    framesProcessed: 12 + (hash % 8),
    processingTime: 1.5 + (hash % 10) / 10,
    modelVersion,
  };
}

async function callDetectionService(fileUrl: string, modelVersion: string) {
  if (FORCE_MOCK) {
    return mockPrediction(fileUrl, modelVersion);
  }

  try {
    const res = await fetch(new URL("/predict", getDetectionServiceUrl()), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Service-Secret": DETECTION_SERVICE_SECRET,
      },
      body: JSON.stringify({ fileUrl, modelVersion }),
      signal: AbortSignal.timeout(120_000),
    });

    if (!res.ok) {
      throw new Error(`Detection service error: ${res.status}`);
    }

    return await safeJson(res);
  } catch (err) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[DetectionService] Falling back to mock:", err);
      return mockPrediction(fileUrl, modelVersion);
    }
    throw err;
  }
}

export const DetectionService = {
  async submit(
    ownerId: string,
    role: AccountRole,
    version: string,
    fileUrl: string,
    fileName: string
  ) {
    const owner = { id: ownerId, role };

    const model = await ModelService.verifyAccess(ownerId, version, role);

    const record = await DetectionRepository.create({
      owner,
      modelVersionId: model.id,
      uploadedFileName: fileName,
      fileUrl,
    });

    await queue.enqueue({
      detectionId: record.id,
      fileUrl,
      modelVersion: version,
    });

    return record;
  },

  async process(detectionId: string, fileUrl: string, modelVersion: string) {
    await DetectionRepository.updateResult(detectionId, { status: "processing" });

    try {
      const data = await callDetectionService(fileUrl, modelVersion);

      await DetectionRepository.updateResult(detectionId, {
        status: "completed",
        predictionResult: data.prediction,
        confidenceScore: data.confidence,
        framesProcessed: data.framesProcessed,
        processingTime: data.processingTime,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      await DetectionRepository.updateResult(detectionId, {
        status: "failed",
        errorMessage: message,
      });
    }
  },
};

queue.onJob(async (job) => {
  await DetectionService.process(job.detectionId, job.fileUrl, job.modelVersion);
});