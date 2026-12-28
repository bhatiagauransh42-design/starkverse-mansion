import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "STARKVERSE — Malibu Point 10880",
  description: "Interactive 3D browser reconstruction of Star Mansion (Malibu Point 10880).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-stark-bg text-stark-text antialiased">{children}</body>
    </html>
  );
}
