/* ============================================================
   components/Home.tsx
   ============================================================ */
"use client";

import Link   from "next/link";
import styles from "@/styles/home.module.css";

export default function Home() {
  return (
    <main className={styles.content}>
      <h1 className={styles.heading}>DeepFake Face Detection System</h1>
      <p className={styles.para1}>
        Upload or stream a video to verify authenticity using AI.
      </p>

      {/* ── Block 1: hero ── */}
      <div className={styles.block1}>
        <div className={styles.info1}>
          <p className={styles.heading2}>Try DeepFake Face Detection Online Free</p>
          <p className={styles.info3}>
            Use our AI-powered deepfake detection system to instantly verify
            whether an image, video, or audio is real or manipulated—delivering
            fast results, clear analysis, and practical insights at no cost.
          </p>
          <Link href="/dashboard">
            <button className={styles.uploadBtn}>
              Try DeepFake Face Detection <span className={styles.arrow}>→</span>
            </button>
          </Link>
        </div>

        <video
          className={styles.video1}
          src="/assets/startpageanimation.mp4"
          autoPlay
          loop
          muted
          playsInline
        />
      </div>

      {/* ── Block 2: how-to ── */}
      <div className={styles.block2}>
        <p className={styles.heading3}>How to use Deep Fake Face Detection System</p>
        <p className={styles.para2}>
          It's super easy. Just follow these steps to check if your video is real
          or totally fake.
        </p>

        <div className={styles.block3}>
          <div className={styles.block4}>
            <p className={styles.step}>Step 1: Upload your File</p>
            <p className={styles.stepInfo}>
              Click the "Upload" button and choose the file you want to check.
              We support most formats MP4. No sign-up, no fuss.
            </p>

            <p className={styles.step}>Step 2: Let AI Do the Work</p>
            <p className={styles.stepInfo}>
              Once your file is uploaded, our AI system starts analyzing it using
              deep learning and neural networks.
            </p>

            <p className={styles.step}>Step 3: View the Results</p>
            <p className={styles.stepInfo}>
              Results appear instantly! You'll see a score showing how "real" or
              "fake" your file is.
            </p>

            <p className={styles.step}>Step 4: Download or Share</p>
            <p className={styles.stepInfo}>
              Click "Download" for a full report or "Copy Link" to share the
              results. Always free.
            </p>

            <Link href="/dashboard">
              <button className={styles.uploadBtn}>
                Try Now <span className={styles.arrow}>→</span>
              </button>
            </Link>
          </div>

          <div className={styles.block5}>
            <video
              className={styles.video2}
              src="/assets/video2.mp4"
              autoPlay
              loop
              muted
              playsInline
            />
          </div>
        </div>
      </div>
    </main>
  );
}
