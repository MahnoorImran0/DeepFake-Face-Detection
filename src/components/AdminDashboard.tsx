"use client";
import { useEffect, useState } from "react";
import { getModelDisplayName } from "@/lib/modelNames";
import { safeJson } from "@/lib/safeJson";
import styles from "@/styles/adminDashboard.module.css";

interface AdminUser {
  id: string;
  name: string | null;
  email: string;
  role?: string;
  provider: string;
  createdAt: string;
  _count: { detections: number; purchases: number };
}

interface AdminDetection {
  id: string;
  uploadedFileName: string;
  status: string;
  predictionResult: string | null;
  confidenceScore: number | null;
  videoFps: number | null;
  videoFrameCount: number | null;
  framesGenerated: number | null;
  fileFormat: string | null;
  fileSizeBytes: number | null;
  createdAt: string;
  user: { name: string | null; email: string } | null;
  admin: { name: string | null; email: string } | null;
  modelVersion: { version: string };
}

function formatBytes(bytes: number | null) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface AdminModel {
  id: string;
  version: string;
  isActive: boolean;
  price: number;
  _count: { purchases: number; detections: number };
}

type Tab = "users" | "detections" | "models";

export default function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("users");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [detections, setDetections] = useState<AdminDetection[]>([]);
  const [models, setModels] = useState<AdminModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    loadTab(tab);
  }, [tab]);

  const loadTab = async (t: Tab) => {
    setLoading(true);

    if (t === "users") {
      const res = await fetch("/api/admin/users");
      setUsers((await safeJson(res)).users || []);
    } else if (t === "detections") {
      const res = await fetch("/api/admin/detections");
      setDetections((await safeJson(res)).detections || []);
    } else {
      const res = await fetch("/api/admin/models");
      setModels((await safeJson(res)).models || []);
    }

    setLoading(false);
  };

  const toggleModel = async (id: string, isActive: boolean) => {
    await fetch("/api/admin/models", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: !isActive }),
    });
    loadTab("models");
  };

  const handleDeleteUser = async (id: string, email: string) => {
    if (!confirm(`Delete user "${email}"? This cannot be undone.`)) return;

    setDeletingId(id);

    try {
      const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      const data = await safeJson(res);

      if (!res.ok) throw new Error(data.message || "Delete failed");

      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not delete user");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className={styles.wrapper}>
      <h1 className={styles.title}>Admin Dashboard</h1>

      <div className={styles.tabs}>
        {(["users", "detections", "models"] as Tab[]).map((t) => (
          <button
            key={t}
            className={`${styles.tab} ${tab === t ? styles.tabActive : ""}`}
            onClick={() => setTab(t)}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {loading && <p className={styles.loading}>Loading...</p>}

      {!loading && tab === "users" && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Provider</th>
                <th>Detections</th>
                <th>Purchases</th>
                <th>Joined</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name || "—"}</td>
                  <td>{u.email}</td>
                  <td>{u.role || "user"}</td>
                  <td>{u.provider}</td>
                  <td>{u._count.detections}</td>
                  <td>{u._count.purchases}</td>
                  <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button
                      className={styles.deleteBtn}
                      onClick={() => handleDeleteUser(u.id, u.email)}
                      disabled={deletingId === u.id}
                    >
                      {deletingId === u.id ? "Deleting..." : "Delete"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === "detections" && (
        <div className={styles.tableWrap}>
          <p className={styles.loading} style={{ marginBottom: "12px", fontSize: "13px" }}>
            Metadata only — video files are never stored on the server.
          </p>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Account</th>
                <th>File</th>
                <th>Model</th>
                <th>Result</th>
                <th>Confidence</th>
                <th>FPS</th>
                <th>Source Frames</th>
                <th>Frames Generated</th>
                <th>Format</th>
                <th>Size</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {detections.map((d) => (
                <tr key={d.id}>
                  <td>
                    {d.admin
                      ? `${d.admin.email} (Admin)`
                      : d.user
                        ? `${d.user.email} (User)`
                        : "Unknown account"}
                  </td>
                  <td>{d.uploadedFileName}</td>
                  <td>{getModelDisplayName(d.modelVersion.version)}</td>
                  <td>{d.predictionResult || "—"}</td>
                  <td>{d.confidenceScore != null ? `${d.confidenceScore.toFixed(1)}%` : "—"}</td>
                  <td>{d.videoFps != null ? d.videoFps.toFixed(1) : "—"}</td>
                  <td>{d.videoFrameCount ?? "—"}</td>
                  <td>{d.framesGenerated ?? "—"}</td>
                  <td>{d.fileFormat || "—"}</td>
                  <td>{formatBytes(d.fileSizeBytes)}</td>
                  <td>{new Date(d.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === "models" && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Version</th>
                <th>Price</th>
                <th>Purchases</th>
                <th>Detections Run</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {models.map((m) => (
                <tr key={m.id}>
                  <td>{m.version}</td>
                  <td>${m.price.toFixed(2)}</td>
                  <td>{m._count.purchases}</td>
                  <td>{m._count.detections}</td>
                  <td>{m.isActive ? "Active" : "Inactive"}</td>
                  <td>
                    <button
                      className={styles.toggleBtn}
                      onClick={() => toggleModel(m.id, m.isActive)}
                    >
                      {m.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

