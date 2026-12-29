import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "STARKVERSE — Malibu Point 10880",
  description: "Interactive 3D browser reconstruction of Star Mansion (Malibu Point 10880).",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "STARKVERSE",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#080D14",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="select-none overflow-hidden bg-stark-bg text-stark-text antialiased touch-none">
        {children}
      </body>
    </html>
  );
}
