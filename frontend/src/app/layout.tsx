import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Zone View — Supply/Demand Zone Charting",
  description: "Professional OHLCV charting with pre-computed supply/demand zone visualization",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
