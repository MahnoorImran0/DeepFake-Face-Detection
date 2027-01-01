/* ============================================================
   layout.tsx  – root layout (shared header + footer + bg)
   ============================================================ */
import "./globals.css";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import ConditionalHeader  from "@/components/ConditionalHeader";
import ConditionalContact from "@/components/ConditionalContact";
import IKProvider          from "@/components/ImageKitProvider";
import styles              from "@/styles/layout.module.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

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
    <html lang="en" className={`${jakarta.variable} ${jetbrains.variable}`}>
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