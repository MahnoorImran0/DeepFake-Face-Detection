/* ============================================================
   components/PrivacyPolicy.tsx
   ============================================================ */
"use client";

import styles from "@/styles/privacyPolicy.module.css";

export default function PrivacyPolicy() {
  return (
    <div className={styles.wrapper}>
      <div className={styles.card}>
        <h1 className={styles.heading}>Privacy Policy</h1>
        <p className={styles.lead}>
          Your privacy is built into the architecture. DeepFakeDetection uses
          privacy-preserving split inference so your videos and face images stay
          strictly in your browser.
        </p>

        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>What Never Leaves Your Device</h2>
          <p className={styles.para}>
            When you analyze a video, your browser samples 30 frames, crops the
            faces locally, and runs the early WebGPU encoder on your own device.
            The raw video file and face pixels are never uploaded or saved to
            our servers.
          </p>
          <ul className={styles.list}>
            <li>Raw videos and face crops stay strictly in browser memory</li>
            <li>Video object URLs are revoked immediately after frame extraction</li>
            <li>Only intermediate feature tensors are evaluated in server RAM (zero disk writes)</li>
            <li>Detection results and Grad-CAM++ previews are scoped per account in your browser</li>
          </ul>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>How Split Inference Works</h2>
          <p className={styles.para}>
            Your device computes early visual features locally and sends only
            compressed intermediate tensors over HTTPS to complete classification
            and Grad-CAM++ localization in memory. Those tensors are discarded
            immediately after returning your result.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>Account &amp; Analytics Metadata</h2>
          <p className={styles.para}>
            If you sign in (via email or Google OAuth), we store basic account
            details (name and email) plus non-media detection metadata (filename,
            model tier, verdict, confidence, and processing time) for service
            analytics—never your video or frames.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>Your Rights</h2>
          <p className={styles.para}>
            You can clear your local detection history at any time by removing
            data from your browser. For account-related requests, contact us at
            the email below.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>Contact Us</h2>
          <p className={styles.para}>
            For questions regarding this Privacy Policy, please reach out at:{" "}
            <a className={styles.link} href="mailto:imahnoor32@gmail.com">
              imahnoor32@gmail.com
            </a>
          </p>
        </section>

        <p className={styles.finalText}>
          ©2027 DeepFakeDetection. All rights reserved.
        </p>
      </div>
    </div>
  );
}
