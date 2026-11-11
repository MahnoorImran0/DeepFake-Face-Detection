/* ============================================================
   components/ImageKitProvider.tsx
   Wraps the app so IKUpload can access the ImageKit context.
   ============================================================ */
"use client";

import { ImageKitProvider } from "imagekitio-next";
import { safeJson } from "@/lib/safeJson";

export default function IKProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ImageKitProvider
      publicKey={process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY ?? ""}
      urlEndpoint={process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ?? ""}
      authenticator={async () => {
        const res  = await fetch("/api/imagekit-auth");
        const data = await safeJson(res);
        if (!res.ok) {
          throw new Error(data.message || "Could not authenticate ImageKit upload.");
        }
        return data; // { token, expire, signature }
      }}
    >
      {children}
    </ImageKitProvider>
  );
}
