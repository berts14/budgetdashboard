import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Budget Calculator",
  description: "Local-first budgeting dashboard with CSV import and auto-categorization",
  themeColor: "#0b1220",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/icon-192.png",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
