"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getModelDisplayName } from "@/lib/modelNames";
import {
  getLocalDetections,
  deleteLocalDetection,
  setLocalDetectionUserScope,
} from "@/lib/localDetection";
import { safeJson } from "@/lib/safeJson";
import styles from "@/styles/detectionHistory.module.css";

export default function DetectionHistoryTable() {
  const [detections, setDetections] = useState<ReturnType<typeof getLocalDetections>>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<"all" | "Real" | "Deepfake">("all");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? safeJson(res) : null))
      .then((data) => {
        if (cancelled) return;
        setLocalDetectionUserScope(data?.user?.id ?? null);
        setDetections(getLocalDetections());
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setDetections(getLocalDetections());
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDelete = (id: string) => {
    if (!confirm("Delete this detection record from your device?")) return;
    deleteLocalDetection(id);
    setDetections(getLocalDetections());
  };

  if (loading) {
    return <p className={styles.loading}>Loading detection history...</p>;
  }

  if (detections.length === 0) {
    return (
      <p className={styles.empty}>
        No detections yet. Upload a video to analyze it locally on your device.
      </p>
    );
  }

  const realCount = detections.filter((d) => d.predictionResult === "Real").length;
  const fakeCount = detections.filter((d) => d.predictionResult === "Deepfake").length;

  const filtered = detections.filter((d) => {
    const matchesQuery = d.uploadedFileName
      .toLowerCase()
      .includes(query.trim().toLowerCase());
    const matchesVerdict =
      verdictFilter === "all" || d.predictionResult === verdictFilter;
    return matchesQuery && matchesVerdict;
  });

  return (
    <div className={styles.container}>
      <div className={styles.statsBar}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Total Scans</span>
          <span className={styles.statValue}>{detections.length}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Real</span>
          <span className={`${styles.statValue} ${styles.real}`}>{realCount}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Deepfakes</span>
          <span className={`${styles.statValue} ${styles.fake}`}>{fakeCount}</span>
        </div>
      </div>

      <div className={styles.toolbar}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by filename..."
          className={styles.searchInput}
        />
        <div className={styles.filterPills}>
          {(["all", "Real", "Deepfake"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setVerdictFilter(opt)}
              className={`${styles.filterPill} ${
                verdictFilter === opt ? styles.filterPillActive : ""
              }`}
            >
              {opt === "all" ? "All" : opt}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.tableWrap}>
        <p className={styles.privacyNote}>
          History is stored only in this browser. It never leaves your device.
        </p>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>File</th>
              <th>Model</th>
              <th>Result</th>
              <th>Confidence</th>
              <th>Status</th>
              <th>Date</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className={styles.noMatch}>
                  No matching detections found.
                </td>
              </tr>
            ) : (
              filtered.map((d) => (
            <tr key={d.id}>
              <td className={styles.fileCell}>{d.uploadedFileName}</td>
              <td>{getModelDisplayName(d.modelVersion.version)}</td>
              <td>
                {d.predictionResult ? (
                  <span className={d.predictionResult === "Deepfake" ? styles.fake : styles.real}>
                    {d.predictionResult}
                  </span>
                ) : (
                  "—"
                )}
              </td>
              <td>{d.confidenceScore ? `${d.confidenceScore.toFixed(1)}%` : "—"}</td>
              <td>
                <span className={`${styles.badge} ${styles[d.status]}`}>{d.status}</span>
              </td>
              <td>{new Date(d.createdAt).toLocaleDateString()}</td>
              <td className={styles.actions}>
                <Link href={`/dashboard/${d.id}`} className={styles.viewLink}>
                  View
                </Link>
                <button className={styles.deleteBtn} onClick={() => handleDelete(d.id)}>
                  Delete
                </button>
              </td>
              </tr>
            ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
