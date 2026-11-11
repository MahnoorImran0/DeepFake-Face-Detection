"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { safeJson } from "@/lib/safeJson";
import styles from "@/styles/auth.module.css";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) {
      setStatus("error");
      setMessage("No verification token found in the link.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await safeJson(res);
        if (res.ok) {
          setStatus("success");
          setMessage(data.message);
          setTimeout(() => router.push("/"), 3000);
        } else {
          setStatus("error");
          setMessage(data.message || "Verification failed.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Something went wrong. Please try again.");
      });
  }, [searchParams, router]);

  return (
    <main className={styles.wrapper}>
      <div className={styles.card}>
        <h1 className={styles.title}>Email Verification</h1>
        {status === "loading" && <p className={styles.subtitle}>Verifying your email...</p>}
        {status === "success" && (
          <>
            <p className={styles.subtitle} style={{ color: "#16a34a" }}>{message}</p>
            <p className={styles.subtitle}>Redirecting to login...</p>
          </>
        )}
        {status === "error" && (
          <>
            <p className={styles.error}>{message}</p>
            <Link href="/" className={styles.linkSmall}>Back to login</Link>
          </>
        )}
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className={styles.wrapper}><p>Loading...</p></main>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
