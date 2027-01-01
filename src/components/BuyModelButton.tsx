// frontend/components/BuyModelButton.tsx
"use client";

import { useState } from "react";
import { getModelDisplayName } from "@/lib/modelNames";
import { safeJson } from "@/lib/safeJson";
import styles from "@/styles/buyModel.module.css";

export default function BuyModelButton({ modelVersion }: { modelVersion: string }) {
  const [loading, setLoading] = useState(false);

  const handleBuy = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelVersion }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        throw new Error(data.message || "Could not start checkout.");
      }
      if (data.url) window.location.href = data.url;
    } finally {
      setLoading(false);
    }
  };

  return (
    <button className={styles.buyBtn} onClick={handleBuy} disabled={loading}>
      {loading ? "Redirecting..." : `Unlock ${getModelDisplayName(modelVersion)}`}
    </button>
  );
}
