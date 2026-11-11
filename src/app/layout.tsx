/* ============================================================
   layout.tsx  – root layout (shared header + footer + bg)
   ============================================================ */
import "./globals.css";
import ConditionalHeader  from "@/components/ConditionalHeader";
import ConditionalContact from "@/components/ConditionalContact";
import IKProvider          from "@/components/ImageKitProvider";
import styles              from "@/styles/layout.module.css";

export const metadata = {
  title: "DeepFake Face Detection",
  description: "AI-powered deepfake detection system",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <IKProvider>
          <div className={styles.background}>
            <ConditionalHeader />
            {children}
            <ConditionalContact />
          </div>
        </IKProvider>
      </body>
    </html>
  );
}