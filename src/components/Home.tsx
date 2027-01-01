/* ============================================================
   components/Home.tsx
   ============================================================ */
"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import styles from "@/styles/home.module.css";

const MODEL_CARDS = [
  {
    title: "Privacy-First Processing",
    desc: "Split inference keeps your raw videos and face crops strictly in your browser.",
  },
  {
    title: "Frame-Level Analysis",
    desc: "Inspect 30 sampled frames with per-frame confidence scores and timeline spikes.",
  },
  {
    title: "Grad-CAM++ Explainability",
    desc: "Pinpoint manipulated facial regions with Inferno heatmaps and bounding boxes.",
  },
  {
    title: "Ultra",
    desc: "Priority tier with enhanced diagnostics and full forensic PDF reporting.",
  },
];

function GoogleAuthBanner() {
  const searchParams = useSearchParams();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || searchParams.get("auth") !== "existing") {
    return null;
  }

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.75rem",
        background: "rgba(56, 189, 248, 0.14)",
        border: "1px solid rgba(56, 189, 248, 0.45)",
        color: "#e5e7eb",
        borderRadius: "0.65rem",
        padding: "0.75rem 1rem",
        marginBottom: "1.25rem",
        fontSize: "0.9rem",
      }}
    >
      <span>You already have an account — logging you in.</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        style={{
          background: "transparent",
          border: "none",
          color: "#38bdf8",
          cursor: "pointer",
          fontWeight: 700,
          fontSize: "0.85rem",
        }}
      >
        Dismiss
      </button>
    </div>
  );
}

export default function Home() {
  const [activeModel, setActiveModel] = useState(0);

  const slideModels = (dir: -1 | 1) => {
    setActiveModel((prev) => (prev + dir + MODEL_CARDS.length) % MODEL_CARDS.length);
  };

  return (
    <main className={styles.content}>
      <Suspense fallback={null}>
        <GoogleAuthBanner />
      </Suspense>

      <div className={styles.eyebrow}>Privacy-First Split Inference</div>
      <h1 className={styles.heading}>DeepFake Face Detection System</h1>
      <p className={styles.para1}>
        Verify video authenticity with EfficientNet-B4 and Grad-CAM++—while keeping your raw video strictly on your device.
      </p>

      {/* ── Block 1: hero ── */}
      <div className={styles.block1}>
        <div className={styles.info1}>
          <p className={styles.heading2}>Forensic-Grade Detection, Zero Video Upload</p>
          <p className={styles.info3}>
            Analyze 30 facial frames across three tiers—Core for fast verdicts,
            Plus for frame-by-frame inspection, and Vision for Grad-CAM++ heatmaps
            and automated region localization.
          </p>
          <Link href="/dashboard">
            <button className={styles.uploadBtn}>
              Try DeepFake Face Detection <span className={styles.arrow}>→</span>
            </button>
          </Link>
        </div>

        <video
          className={styles.video1}
          src="/assets/NEW-VID.mp4"
          autoPlay
          loop
          muted
          playsInline
          onTimeUpdate={(e) => {
            if (e.currentTarget.currentTime >= 5) {
              e.currentTarget.currentTime = 0;
            }
          }}
        />
      </div>

      {/* ── Centered single sliding model card ── */}
      <div className={styles.featureSliderWrap}>
        <div className={styles.featureHeader}>
          <h2 className={styles.featureSectionHeading}>Models</h2>
          <div className={styles.sliderBtns}>
            <button
              type="button"
              className={styles.sliderBtn}
              onClick={() => slideModels(-1)}
              aria-label="Previous model"
            >
              ←
            </button>
            <button
              type="button"
              className={styles.sliderBtn}
              onClick={() => slideModels(1)}
              aria-label="Next model"
            >
              →
            </button>
          </div>
        </div>

        <div className={styles.featureViewport}>
          <div
            className={styles.featureTrack}
            style={{ transform: `translateX(-${activeModel * 100}%)` }}
          >
            {MODEL_CARDS.map((card) => (
              <div key={card.title} className={styles.featureSlide}>
                <div className={styles.featureCard}>
                  <h3 className={styles.featureTitle}>{card.title}</h3>
                  <p className={styles.featureDesc}>{card.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.sliderDots}>
          {MODEL_CARDS.map((card, idx) => (
            <button
              key={card.title}
              type="button"
              className={`${styles.sliderDot} ${
                idx === activeModel ? styles.sliderDotActive : ""
              }`}
              onClick={() => setActiveModel(idx)}
              aria-label={`Show ${card.title}`}
            />
          ))}
        </div>
      </div>

      {/* ── Block 2: how-to ── */}
      <div className={styles.block2}>
        <p className={styles.heading3}>How It Works</p>
        <p className={styles.para2}>
          Four streamlined steps from local frame extraction to a downloadable forensic PDF report.
        </p>

        <div className={styles.block3}>
          <div className={styles.block4}>
            <div className={styles.stepCard}>
              <p className={styles.step}>01 · Choose Tier & Video</p>
              <p className={styles.stepInfo}>
                Pick Core, Plus, or Vision and select an MP4, MOV, or AVI file
                with an instant local video preview.
              </p>
            </div>

            <div className={styles.stepCard}>
              <p className={styles.step}>02 · On-Device Feature Extraction</p>
              <p className={styles.stepInfo}>
                Your browser samples 30 keyframes, crops faces locally, and runs
                the early WebGPU encoder—the video never leaves your device.
              </p>
            </div>

            <div className={styles.stepCard}>
              <p className={styles.step}>03 · Inspect Scores & Grad-CAM++</p>
              <p className={styles.stepInfo}>
                Explore the confidence gauge, 30-frame probability timeline,
                Grad-CAM++ heatmaps, and automated region boxes.
              </p>
            </div>

            <div className={styles.stepCard}>
              <p className={styles.step}>04 · Export Forensic PDF</p>
              <p className={styles.stepInfo}>
                Download a structured .pdf report containing the verdict, model
                metrics, and top flagged frames.
              </p>
            </div>
          </div>

          <div className={styles.block5}>
            <video
              className={styles.video2}
              src="/assets/NEW-VID-2.mp4"
              autoPlay
              loop
              muted
              playsInline
              onTimeUpdate={(e) => {
                if (e.currentTarget.currentTime >= 60) {
                  e.currentTarget.currentTime = 0;
                }
              }}
            />
          </div>
        </div>
      </div>

      {/* ── Block 3: privacy & protection ── */}
      <section className={styles.protectionSection}>
        <p className={styles.heading3}>How Your Videos Are Protected</p>
        <p className={styles.para2}>
          Engineered with split-inference architecture so your raw media never touches our servers.
        </p>

        <div className={styles.protectionGrid}>
          <div className={styles.protectionCard}>
            <h3 className={styles.protectionTitle}>Zero Video Upload</h3>
            <p className={styles.protectionText}>
              Frame sampling and 1.3× face cropping happen entirely inside your
              browser memory. The video URL is revoked immediately after extraction.
            </p>
          </div>

          <div className={styles.protectionCard}>
            <h3 className={styles.protectionTitle}>In-Memory Feature Analysis</h3>
            <p className={styles.protectionText}>
              Only compressed intermediate feature tensors are evaluated in RAM.
              No video frames or face images are ever written to disk.
            </p>
          </div>

          <div className={styles.protectionCard}>
            <h3 className={styles.protectionTitle}>Account-Scoped History</h3>
            <p className={styles.protectionText}>
              Your detection results and Grad-CAM++ previews stay isolated per
              account in your own browser storage.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
