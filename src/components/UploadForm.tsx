
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BuyModelButton from "@/components/BuyModelButton";
import { getModelDisplayName } from "@/lib/modelNames";
import { analyzeVideoWithModel } from "@/lib/modelDetection";
import { preloadSplitInferenceModels } from "@/lib/splitInference";
import {
  reportDetectionMetadata,
  saveLocalDetection,
  setLocalDetectionUserScope,
} from "@/lib/localDetection";
import { safeJson } from "@/lib/safeJson";
import styles from "@/styles/uploadForm.module.css";

interface ModelInfo {
  version: string;
  price: number;
  description: string | null;
  hasAccess: boolean;
}

const TIER_TAGS: Record<string, string> = {
  "v1.0": "Quick Verdict",
  "v2.0": "30-Frame Crops",
  "v3.0": "Grad-CAM++ XAI",
  "v4.0": "Priority Pro",
};

const pipelineSteps = [
  {
    title: "Video Ingestion",
    detail: "Validating media stream & preparing local buffer",
    minProgress: 0,
  },
  {
    title: "Frame Sampling",
    detail: "Extracting 30 representative keyframes (256×256)",
    minProgress: 20,
  },
  {
    title: "Neural Analysis",
    detail: "Evaluating facial artifacts & temporal consistency",
    minProgress: 45,
  },
  {
    title: "Result Aggregation",
    detail: "Computing confidence score & frame-level report",
    minProgress: 85,
  },
];

export default function UploadForm() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [modelVersion, setModelVersion] = useState("v1.0");
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<"idle" | "processing" | "error">("idle");
  const [error, setError] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [gpuReady, setGpuReady] = useState<boolean | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const gpu =
      typeof navigator !== "undefined"
        ? (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu
        : undefined;
    if (!gpu) {
      setGpuReady(false);
      return;
    }
    gpu
      .requestAdapter()
      .then((adapter) => setGpuReady(Boolean(adapter)))
      .catch(() => setGpuReady(false));
  }, []);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    preloadSplitInferenceModels();

    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? safeJson(res) : null))
      .then((data) => setLocalDetectionUserScope(data?.user?.id ?? null))
      .catch(() => {});

    fetch("/api/models")
      .then((res) => (res.ok ? safeJson(res) : { models: [] }))
      .then((data) => {
        setModels(data.models ?? []);
        if (data.models?.length) {
          const firstAccessible = data.models.find((m: ModelInfo) => m.hasAccess);
          if (firstAccessible) setModelVersion(firstAccessible.version);
        }
      })
      .catch(() => setModels([]));
  }, []);

  useEffect(() => {
    if (stage !== "processing") return;

    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [stage]);

  const selectedModel = models.find((m) => m.version === modelVersion);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
    setError("");
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (stage === "processing") return;
    const dropped = e.dataTransfer.files?.[0] ?? null;
    if (dropped) {
      setFile(dropped);
      setError("");
    }
  };

  const runAnalysis = async (targetFile: File, targetVersion: string) => {
    setError("");
    setElapsedSec(0);
    setStage("processing");
    setProgress(0);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await analyzeVideoWithModel(
        targetFile,
        targetVersion,
        setProgress,
        controller.signal
      );
      saveLocalDetection(result);
      await reportDetectionMetadata(result);
      router.push(`/dashboard/${result.id}`);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStage("idle");
        setProgress(0);
        return;
      }
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setStage("error");
    } finally {
      abortRef.current = null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!file) {
      setError("Please select a video file.");
      return;
    }

    if (selectedModel && !selectedModel.hasAccess) {
      setError("You need to purchase this model before analyzing.");
      return;
    }

    await runAnalysis(file, modelVersion);
  };

  const handleTrySample = async () => {
    if (stage === "processing") return;
    setError("");
    try {
      const res = await fetch("/assets/052_108.mp4");
      if (!res.ok) throw new Error("Sample video not found.");
      const blob = await res.blob();
      const sampleFile = new File([blob], "052_108.mp4", { type: "video/mp4" });
      setFile(sampleFile);
      setModelVersion("v3.0");
      await runAnalysis(sampleFile, "v3.0");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load sample video.");
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.enginePill}>
        <span
          className={`${styles.engineDot} ${
            gpuReady ? styles.engineDotGpu : styles.engineDotWasm
          }`}
        />
        <span>
          {gpuReady === null
            ? "Initializing Split-Inference Engine..."
            : gpuReady
              ? "WebGPU Active · Split-Inference Privacy Mode"
              : "WASM Edge Active · Split-Inference Privacy Mode"}
        </span>
      </div>

      <p className={styles.statusText}>
        Your video stays in your browser. Only intermediate feature tensors are
        evaluated in memory—raw frames are never uploaded.
      </p>

      <div className={styles.field}>
        <span className={styles.label}>Select Model Tier</span>

        <div className={styles.tierGrid}>
          {models.map((m) => {
            const isSelected = m.version === modelVersion;
            const tag = TIER_TAGS[m.version];
            return (
              <button
                key={m.version}
                type="button"
                disabled={stage === "processing"}
                onClick={() => setModelVersion(m.version)}
                className={`${styles.tierCard} ${
                  isSelected ? styles.tierCardActive : ""
                } ${!m.hasAccess ? styles.tierCardLocked : ""}`}
              >
                <div className={styles.tierTop}>
                  <span className={styles.tierName}>
                    {getModelDisplayName(m.version)}
                  </span>
                  {!m.hasAccess ? (
                    <span className={styles.tierBadgePaid}>
                      ${m.price} · Paid tier
                    </span>
                  ) : tag ? (
                    <span className={styles.tierBadgeFree}>{tag}</span>
                  ) : null}
                </div>
                {m.description && (
                  <span className={styles.tierDesc}>{m.description}</span>
                )}
              </button>
            );
          })}
        </div>

        {selectedModel && !selectedModel.hasAccess && (
          <div style={{ marginTop: "10px" }}>
            <BuyModelButton modelVersion={selectedModel.version} />
          </div>
        )}
      </div>

      <div
        className={`${styles.dropzone} ${dragOver ? styles.dropzoneActive : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (stage !== "processing") setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          id="file"
          type="file"
          accept="video/*"
          onChange={handleFileChange}
          disabled={stage === "processing"}
          className={styles.fileInput}
        />

        <label htmlFor="file" className={styles.dropzoneLabel}>
          {file ? (
            <span className={styles.fileMeta}>
              <strong>{file.name}</strong> · {(file.size / (1024 * 1024)).toFixed(2)} MB
            </span>
          ) : (
            "Drag & drop a video here, or click to browse (MP4, MOV, AVI — max 100MB)"
          )}
        </label>
      </div>

      <div className={styles.sampleRow}>
        <button
          type="button"
          onClick={handleTrySample}
          disabled={stage === "processing"}
          className={styles.sampleBtn}
        >
          Try Sample Video (052_108.mp4 · Vision)
        </button>
      </div>

      {previewUrl && (
        <div className={styles.videoPreviewWrap}>
          <video
            src={previewUrl}
            controls
            muted
            playsInline
            className={styles.videoPreview}
          />
        </div>
      )}

      {stage === "processing" && (
        <div className={styles.progressPanel}>
          <div className={styles.progressHeader}>
            <span className={styles.progressTitle}>
              <span className={styles.spinner} />
              Local AI Pipeline Active
            </span>
            <span className={styles.progressMeta}>
              {progress}% · {elapsedSec}s elapsed
            </span>
          </div>

          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{ width: `${progress}%` }}
            />
          </div>

          <ul className={styles.stepList}>
            {pipelineSteps.map((step, index) => {
              const nextMin = pipelineSteps[index + 1]?.minProgress ?? 101;
              const isDone = progress >= nextMin;
              const isActive = !isDone && progress >= step.minProgress;

              return (
                <li
                  key={step.title}
                  className={`${styles.stepItem} ${
                    isDone
                      ? styles.stepDone
                      : isActive
                        ? styles.stepActive
                        : styles.stepPending
                  }`}
                >
                  <span className={styles.stepIndicator}>
                    {isDone ? "✓" : isActive ? <span className={styles.pulseDot} /> : "○"}
                  </span>
                  <div className={styles.stepContent}>
                    <span className={styles.stepTitle}>{step.title}</span>
                    {isActive && (
                      <span className={styles.stepDetail}>{step.detail}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            onClick={handleCancel}
            className={styles.cancelBtn}
          >
            Cancel Analysis
          </button>
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}

      <button
        type="submit"
        className={styles.submitBtn}
        disabled={
          stage === "processing" ||
          (selectedModel !== undefined && !selectedModel.hasAccess)
        }
      >
        {stage === "idle" || stage === "error"
          ? "Analyze Video Locally"
          : "Processing..."}
        <span className={styles.arrow}>→</span>
      </button>
    </form>
  );
}
