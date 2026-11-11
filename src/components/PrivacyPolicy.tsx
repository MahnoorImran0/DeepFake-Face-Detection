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
          Your privacy is our priority. DeepFakeDetection is built so your videos
          and detection results stay on your device — not on our servers.
        </p>

        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>What We Do Not Collect</h2>
          <p className={styles.para}>
            We do not collect, upload, or store your videos on our servers. When
            you run a detection, your file is processed locally on your computer
            through the detection service on your machine. Results are saved only
            in your browser and are never sent to our cloud or database.
          </p>
          <ul className={styles.list}>
            <li>Videos are never uploaded to our servers</li>
            <li>Detection results are never stored on our servers</li>
            <li>Your analysis history stays in your browser only</li>
            <li>We do not sell or share your media or detection data</li>
          </ul>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>How Detection Works</h2>
          <p className={styles.para}>
            All videos and results are analyzed locally on your device. The
            detection model runs on your computer, and your media never leaves
            your machine for processing. Nothing from your upload is persisted on
            our backend.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHeading}>Account Information</h2>
          <p className={styles.para}>
            If you create an account, we only store basic login details (such as
            your email and name) so you can sign in. This information is separate
            from video detection and is not used to process or store your uploads.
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
          ©2025 DeepFakeDetection. All rights reserved.
        </p>
      </div>
    </div>
  );
}
