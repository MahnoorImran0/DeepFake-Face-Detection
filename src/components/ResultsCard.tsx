// frontend/components/ResultsCard.tsx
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
  };
}

export default function ResultsCard({ detection }: ResultsCardProps) {
  const isFake = detection.predictionResult === "Deepfake";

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
            <span className={styles.resultLabel}>{detection.predictionResult}</span>
            <span className={styles.confidence}>
              {detection.confidenceScore?.toFixed(1)}% confidence
            </span>
          </div>

          <div className={styles.grid}>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Model Version</span>
              <span className={styles.statValue}>{detection.modelVersion.version}</span>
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
