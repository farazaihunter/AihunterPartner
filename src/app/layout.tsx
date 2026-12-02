import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AIHunter Partner · X Creator Network", template: "%s · AIHunter Partner" },
  description: "A private, verified community for X creators. Grouped by audience size, built for real feedback, never engagement exchanges.",
};

export const viewport: Viewport = { themeColor: "#111c3d", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
