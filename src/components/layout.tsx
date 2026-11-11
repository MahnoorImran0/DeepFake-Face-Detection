import IKProvider from "@/components/ImageKitProvider";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <IKProvider>
          {children}
        </IKProvider>
      </body>
    </html>
  );
}