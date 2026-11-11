"use client";

import { useState, useRef } from "react";
import { IKUpload } from "imagekitio-next";
import styles from "@/styles/upload.module.css";

export default function Upload() {
  const [dragOver, setDragOver]     = useState(false);
  const [uploading, setUploading]   = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [error, setError]           = useState<string | null>(null);
  const fileInputRef                = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);

    const files    = e.dataTransfer.files;
    const mp4Files = Array.from(files).filter((f) => f.type === "video/mp4");

    if (mp4Files.length && fileInputRef.current) {
      const dt = new DataTransfer();
      mp4Files.forEach((f) => dt.items.add(f));
      fileInputRef.current.files = dt.files;
      fileInputRef.current.dispatchEvent(new Event("change", { bubbles: true }));
    }
  };

  return (
    <div className={styles.wrapper}>
      <h1 className={styles.heading}>DeepFake Face Detection Online</h1>
      <p className={styles.para1}>
        Our deepfake image detection gives you a precise authenticity score.
        Protect your content with real-time analysis.
      </p>

      <div className={styles.box}>
        <p className={styles.heading2}>Upload your files here</p>

        {/* Drop zone */}
        <div
          className={`${styles.dropZone} ${dragOver ? styles.dragOver : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? (
            <p>Uploading... please wait</p>
          ) : uploadedUrl ? (
            <p style={{ color: "green" }}>✓ Upload successful!</p>
          ) : (
            <p>Drag & Drop your <strong>.mp4</strong> files here, or click to select</p>
          )}

          <IKUpload
            ref={fileInputRef}
            fileName="deepfake-upload.mp4"
            folder={"/"}
            accept="video/mp4"
            style={{ display: "none" }}
            onUploadStart={() => {
              console.log("Upload started");
              setUploading(true);
              setError(null);
              setUploadedUrl(null);
            }}
            onError={(err) => {
              console.error("Upload error:", JSON.stringify(err, null, 2));
              setUploading(false);
              setError("Upload failed: " + (err?.message ?? JSON.stringify(err)));
            }}
            onSuccess={(res) => {
              console.log("Upload success:", res);
              setUploading(false);
              setUploadedUrl(res.url);
            }}
          />
        </div>

        {error && (
          <p style={{ color: "red", marginTop: "8px", fontSize: "14px" }}>
            {error}
          </p>
        )}

        {uploadedUrl && (
          <p style={{ color: "green", marginTop: "8px", fontSize: "14px" }}>
            File uploaded successfully.{" "}
            <a href={uploadedUrl} target="_blank" rel="noreferrer">View on ImageKit</a>
          </p>
        )}

        <button
          className={styles.analyzeBtn}
          disabled={uploading}
          onClick={() => {
            if (!uploadedUrl) {
              fileInputRef.current?.click();
            }
          }}
        >
          {uploading ? "Uploading..." : "Analyze Now"}
        </button>
      </div>
    </div>
  );
}