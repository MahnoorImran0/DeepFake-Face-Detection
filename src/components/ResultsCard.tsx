"use client";

import Link from "next/link";
import type { FrameAnalysisResult, VideoMetadata } from "@/lib/localDetection";
import { getModelDisplayName } from "@/lib/modelNames";
import styles from "@/styles/resultsCard.module.css";

interface ResultsCardProps {
  detection: {
    uploadedFileName: string;
    status: string;
    predictionResult?: string | null;
    confidenceScore?: number | null;
    framesProcessed?: number | null;
    processingTime?: number | null;
    createdAt: string;
    modelVersion: { version: string };
    errorMessage?: string | null;
    frameResults?: FrameAnalysisResult[];
    videoMetadata?: VideoMetadata;
  };
}

export default function ResultsCard({ detection }: ResultsCardProps) {
  const isFake = detection.predictionResult === "Deepfake";
  const confidencePct = Math.max(0, Math.min(100, detection.confidenceScore ?? 0));

  const handleDownloadReport = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "a4" });

    // Header bar
    doc.setFillColor(2, 6, 23);
    doc.rect(0, 0, 595, 84, "F");
    doc.setTextColor(56, 189, 248);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("DeepFake Face Detection Report", 40, 44);
    doc.setTextColor(156, 163, 175);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Generated ${new Date().toLocaleString()}`, 40, 64);

    // Verdict banner
    const verdictColor = isFake ? [239, 68, 68] : [34, 197, 94];
    doc.setDrawColor(verdictColor[0], verdictColor[1], verdictColor[2]);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(40, 110, 515, 64, 6, 6, "FD");
    doc.setTextColor(verdictColor[0], verdictColor[1], verdictColor[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text(detection.predictionResult || "Unknown", 58, 146);
    doc.setTextColor(51, 65, 85);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.text(`${confidencePct.toFixed(1)}% confidence`, 58, 164);

    // Details table
    const rows: [string, string][] = [
      ["Video File", detection.uploadedFileName],
      ["Model", getModelDisplayName(detection.modelVersion.version)],
      ["Frames Processed", String(detection.framesProcessed ?? "—")],
      ["Processing Time", `${detection.processingTime ?? "—"}s`],
      ["Analyzed At", new Date(detection.createdAt).toLocaleString()],
      ["Status", detection.status],
    ];

    let y = 210;
    doc.setFontSize(11);
    for (const [label, value] of rows) {
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "bold");
      doc.text(label, 40, y);
      doc.setTextColor(15, 23, 42);
      doc.setFont("helvetica", "normal");
      doc.text(value, 190, y, { maxWidth: 365 });
      doc.setDrawColor(226, 232, 240);
      doc.line(40, y + 10, 555, y + 10);
      y += 32;
    }

    const framesWithThumbs = (detection.frameResults ?? []).filter(
      (f) => Boolean(f.thumbnailBase64)
    );
    if (framesWithThumbs.length > 0) {
      const flagged = framesWithThumbs
        .filter((f) => f.label === "Deepfake")
        .sort((a, b) => b.confidence - a.confidence);
      const rest = framesWithThumbs.filter((f) => f.label !== "Deepfake");
      const selectedFrames = [...flagged, ...rest].slice(0, 4);

      y += 18;
      doc.setTextColor(15, 23, 42);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text(
        flagged.length > 0
          ? "Top Flagged Frames (Grad-CAM++ / Crops)"
          : "Sampled Frame Previews",
        40,
        y
      );
      y += 16;

      const cardW = 120;
      const gap = 11;
      selectedFrames.forEach((frame, idx) => {
        const x = 40 + idx * (cardW + gap);
        try {
          doc.addImage(
            `data:image/jpeg;base64,${frame.thumbnailBase64}`,
            "JPEG",
            x,
            y,
            cardW,
            cardW
          );
        } catch {
          // Ignore malformed frame image
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        doc.text(
          `#${frame.frameIndex + 1} · ${frame.timestampSec.toFixed(1)}s`,
          x,
          y + cardW + 13
        );
        doc.setFont("helvetica", "normal");
        doc.setTextColor(
          frame.label === "Deepfake" ? 220 : 22,
          frame.label === "Deepfake" ? 38 : 163,
          frame.label === "Deepfake" ? 38 : 74
        );
        doc.text(
          `${frame.label} (${frame.confidence.toFixed(1)}%)`,
          x,
          y + cardW + 25
        );
      });
    }

    const baseName = detection.uploadedFileName.replace(/\.[^.]+$/, "");
    doc.save(`${baseName}-report.pdf`);
  };

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h2 className={styles.fileName}>{detection.uploadedFileName}</h2>
        <span className={`${styles.badge} ${styles[detection.status]}`}>
          {detection.status}
        </span>
      </div>

      {detection.status === "completed" && (
        <>
          <div className={`${styles.resultBanner} ${isFake ? styles.fake : styles.real}`}>
            <div className={styles.resultTop}>
              <span className={styles.resultLabel}>{detection.predictionResult}</span>
              <span className={styles.confidence}>
                {confidencePct.toFixed(1)}% confidence
              </span>
            </div>
            <div className={styles.gaugeTrack}>
              <div
                className={`${styles.gaugeFill} ${isFake ? styles.gaugeFake : styles.gaugeReal}`}
                style={{ width: `${confidencePct}%` }}
              />
            </div>
          </div>

          <div className={styles.grid}>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Model</span>
              <span className={styles.statValue}>
                {getModelDisplayName(detection.modelVersion.version)}
              </span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Frames Processed</span>
              <span className={styles.statValue}>{detection.framesProcessed}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Processing Time</span>
              <span className={styles.statValue}>{detection.processingTime}s</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Uploaded</span>
              <span className={styles.statValue}>
                {new Date(detection.createdAt).toLocaleString()}
              </span>
            </div>
            {detection.videoMetadata && (
              <>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Resolution</span>
                  <span className={styles.statValue}>
                    {detection.videoMetadata.width} × {detection.videoMetadata.height}
                  </span>
                </div>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Frame Rate &amp; Duration</span>
                  <span className={styles.statValue}>
                    {detection.videoMetadata.fps} FPS · {detection.videoMetadata.durationSec}s
                  </span>
                </div>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>File Size</span>
                  <span className={styles.statValue}>
                    {(detection.videoMetadata.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                  </span>
                </div>
              </>
            )}
          </div>

          <div className={styles.actionsRow}>
            <Link href="/dashboard" className={styles.detectAgainBtn}>
              Detect again
              <span className={styles.arrow}>→</span>
            </Link>
            <button
              type="button"
              onClick={handleDownloadReport}
              className={styles.downloadBtn}
            >
              Download Report
            </button>
          </div>
        </>
      )}

      {detection.status === "processing" && (
        <div className={styles.processing}>
          <span className={styles.spinner} />
          Analyzing video — this may take a minute...
        </div>
      )}

      {detection.status === "pending" && (
        <div className={styles.processing}>
          <span className={styles.spinner} />
          Queued for analysis...
        </div>
      )}

      {detection.status === "failed" && (
        <div className={styles.errorBanner}>
          Detection failed: {detection.errorMessage || "Unknown error"}
        </div>
      )}
    </div>
  );
}
