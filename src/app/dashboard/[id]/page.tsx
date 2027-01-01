"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getLocalDetection, setLocalDetectionUserScope } from "@/lib/localDetection";
import { safeJson } from "@/lib/safeJson";
import ResultsCard from "@/components/ResultsCard";
import FrameAnalysisPanel from "@/components/FrameAnalysisPanel";
import DetectionHistoryTable from "@/components/DetectionHistoryTable";
import styles from "@/styles/dashboard.module.css";

export default function DetectionDetailPage() {
const params = useParams();
const router = useRouter();
const id = params.id as string;

const [isCheckingAuth, setIsCheckingAuth] = useState(true);
const [detection, setDetection] = useState(() => getLocalDetection(id));

useEffect(() => {
let cancelled = false;

async function checkAuth() {
  try {
    const response = await fetch("/api/auth/me", {
      cache: "no-store",
    });

    if (!response.ok) {
      router.replace("/");
      return;
    }

    const meData = await safeJson(response);
    setLocalDetectionUserScope(meData?.user?.id ?? null);

    if (cancelled) return;

    const result = getLocalDetection(id);

    if (!result) {
      router.replace("/dashboard");
      return;
    }

    setDetection(result);
    setIsCheckingAuth(false);
  } catch {
    router.replace("/");
  }
}

checkAuth();

return () => {
  cancelled = true;
};

}, [id, router]);

if (isCheckingAuth || !detection) {
return ( <main className={styles.wrapper}> <p>Loading...</p> </main>
);
}

return ( <main className={styles.wrapper}> <h1 className={styles.title}>Detection Result</h1>

  <p
    className={styles.sectionTitle}
    style={{ fontSize: "13px", textTransform: "none", letterSpacing: "normal" }}
  >
    This result is stored only on your device. Video metadata (not the file) is reported to the
    server for admin analytics.
  </p>

  <div className={styles.grid}>
    <ResultsCard detection={detection} />

    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>History</h2>
      <DetectionHistoryTable />
    </section>
  </div>

  {detection.frameResults && detection.frameResults.length > 0 && (
    <FrameAnalysisPanel
      frameResults={detection.frameResults}
      videoPrediction={detection.predictionResult}
    />
  )}
</main>

);
}
