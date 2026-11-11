"use client";

import Image  from "next/image";
import Link   from "next/link";
import styles from "@/styles/about.module.css";

export default function About() {
  return (
    <div className={styles.outerBlock}>
      <div className={styles.innerBlock}>

        <h1 className={styles.heading}>ABOUT US</h1>
        <p className={styles.para}>Meet the team behind DeepFake Face Detection.</p>
        <p className={styles.para}>
          We are a team of AI and Machine Learning developers specialising in
          computer vision and deepfake detection.
        </p>
        <p className={styles.para}>Let us ask you first:</p>

        <p className={styles.callout}>
          Worried about manipulated and fake videos spreading online?
        </p>

        {/* Image row 1 */}
        <div className={styles.imageRow}>
          {["img5.jfif","img7.jfif","img6.jfif","img8.jfif"].map((src) => (
            <Image
              key={src}
              className={styles.roundedImg}
              src={`/assets/${src}`}
              alt="deepfake example"
              width={180}
              height={255}
            />
          ))}
        </div>

        <p className={styles.para}>Let us take you through our journey.</p>

        {/* Our Story */}
        <h1 className={styles.heading}>Our Story</h1>
        <p className={styles.para}>
          It started with a simple question:{" "}
          <em>can we still trust what we see online?</em> As AI-generated videos
          became more convincing, manipulated faces began spreading faster than
          truth. As a team of AI and Machine Learning developers, we set out to
          expose what the human eye cannot see. Through deep learning and
          face-level analysis, we built a system designed not to create
          deception, but to detect it and protect digital authenticity.
        </p>

        {/* Image row 2 */}
        <div className={styles.imageRow}>
          {["img1.jfif","img2.jfif","img3.jfif","img4.jfif"].map((src) => (
            <Image
              key={src}
              className={styles.roundedImg}
              src={`/assets/${src}`}
              alt="team photo"
              width={180}
              height={255}
            />
          ))}
        </div>

        {/* Our Mission */}
        <h1 className={styles.heading}>Our Mission</h1>
        <p className={styles.para}>
          Our mission is to defend digital truth by detecting fake and
          manipulated facial content with accuracy and reliability. We aim to
          make deepfake detection accessible, transparent, and effective, helping
          users trust what they see in an AI-driven world.
        </p>

        {/* Mission pillars */}
        <div className={styles.pillarsRow}>
          {[
            { src: "3.png",      label: "Protect" },
            { src: "img10.jfif", label: "Educate" },
            { src: "2-1.png",    label: "Empower" },
          ].map(({ src, label }) => (
            <div key={label} className={styles.pillar}>
              <Image
                className={styles.pillarImg}
                src={`/assets/${src}`}
                alt={label}
                width={70}
                height={60}
              />
              <p className={styles.pillarLabel}>{label}</p>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className={styles.ctaRow}>
          <Link href="/upload">
            <button className={styles.uploadBtn}>
              Try DeepFake Face Detection <span className={styles.arrow}>→</span>
            </button>
          </Link>
        </div>

      </div>
    </div>
  );
}
