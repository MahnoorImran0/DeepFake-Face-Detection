/* ============================================================
   components/Contact.tsx  – shared footer
   ============================================================ */
import Link   from "next/link";
import styles from "@/styles/contact.module.css";

export default function Contact() {
  return (
    <footer>
      <div className={styles.contactBlock}>
        <div className={styles.contact1}>
          <p className={styles.contactHeading}>DeepFake Face Detection</p>
          <p className={styles.contactPara}>
            Free AI-powered tool to identify facial videos against misinformation
            and fraud.
          </p>
        </div>

        <div className={styles.contact1}>
          <p className={styles.contactHeading}>About Us</p>
          <Link href="/about"         className={styles.contactLink}>About</Link>
          <Link href="/privacyPolicy" className={styles.contactLink}>Privacy Policy</Link>
        </div>

        <div className={styles.contact1}>
          <p className={styles.contactHeading}>Contact Us</p>
          <p className={styles.contactPara}>Email: imahnoor32@gmail.com</p>
          <p className={styles.contactPara}>Helpline: 101-11-100</p>
        </div>
      </div>

      <p className={styles.finalText}>
        ©2025 DeepFake Face Detection. All rights reserved.
      </p>
    </footer>
  );
}
