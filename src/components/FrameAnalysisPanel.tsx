"use client";

import { useMemo, useState } from "react";
import type { FrameAnalysisResult } from "@/lib/localDetection";
import styles from "@/styles/frameAnalysis.module.css";

interface FrameAnalysisPanelProps {
  frameResults: FrameAnalysisResult[];
  videoPrediction: string;
}

function thumbSrc(base64?: string) {
  return base64 ? `data:image/jpeg;base64,${base64}` : null;
}

export default function FrameAnalysisPanel({
  frameResults,
  videoPrediction,
}: FrameAnalysisPanelProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const selected = frameResults[selectedIndex];
  const fakeCount = useMemo(
    () => frameResults.filter((f) => f.label === "Deepfake").length,
    [frameResults]
  );

  if (!frameResults.length || !selected) {
    return null;
  }

  const selectedSrc = thumbSrc(selected.thumbnailBase64);

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <h2 className={styles.title}>Frame-Level Analysis</h2>
        <p className={styles.subtitle}>
          {fakeCount} of {frameResults.length} sampled frames flagged as manipulated.
          {fakeCount === 0 && videoPrediction === "Real"
            ? " Per-frame scores vary around the overall Real classification."
            : ""}
        </p>
      </div>

      <div className={styles.strip}>
        {frameResults.map((frame) => {
          const src = thumbSrc(frame.thumbnailBase64);
          return (
            <button
              key={frame.frameIndex}
              type="button"
              className={`${styles.frameChip} ${
                frame.label === "Deepfake" ? styles.frameFake : styles.frameReal
              } ${selectedIndex === frame.frameIndex ? styles.frameSelected : ""}`}
              onClick={() => setSelectedIndex(frame.frameIndex)}
              title={`Frame ${frame.frameIndex + 1} — ${frame.label} (${frame.confidence}%)`}
            >
              {src ? (
                <img src={src} alt={`Frame ${frame.frameIndex + 1}`} className={styles.chipThumb} />
              ) : (
                <span className={styles.chipIndex}>{frame.frameIndex + 1}</span>
              )}
              <span className={styles.chipLabel}>{frame.label === "Deepfake" ? "Fake" : "Real"}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.detail}>
        <div className={styles.preview}>
          <div className={styles.previewInner}>
            {selectedSrc ? (
              <img
                src={selectedSrc}
                alt={`Frame ${selected.frameIndex + 1} preview`}
                className={styles.previewImage}
              />
            ) : (
              <span className={styles.previewPlaceholder}>No preview available</span>
            )}
            {selected.regions.map((region, i) => (
              <div
                key={`${selected.frameIndex}-region-${i}`}
                className={styles.regionBox}
                style={{
                  left: `${region.x * 100}%`,
                  top: `${region.y * 100}%`,
                  width: `${region.width * 100}%`,
                  height: `${region.height * 100}%`,
                }}
                title={region.label}
              >
                <span className={styles.regionLabel}>{region.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.meta}>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Frame</span>
            <span className={styles.metaValue}>
              #{selected.frameIndex + 1} (source frame {selected.sourceFrameIndex})
            </span>
          </div>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Timestamp</span>
            <span className={styles.metaValue}>{selected.timestampSec.toFixed(2)}s</span>
          </div>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Classification</span>
            <span
              className={`${styles.metaValue} ${
                selected.label === "Deepfake" ? styles.fakeText : styles.realText
              }`}
            >
              {selected.label} ({selected.confidence.toFixed(1)}%)
            </span>
          </div>
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Manipulated regions</span>
            <span className={styles.metaValue}>
              {selected.regions.length
                ? selected.regions.map((r) => r.label).join(", ")
                : "None detected"}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
