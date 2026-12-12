import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import WebVitalsReporter from "@/components/telemetry/WebVitalsReporter";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f8fafc",
};

export const metadata: Metadata = {
  title: {
    default: "ArgusSiteSentinel",
    template: "%s | ArgusSiteSentinel",
  },
  description:
    "Monitor websites and APIs, track uptime, and manage incidents with ArgusSiteSentinel.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={geistSans.variable}>
      <body className="min-h-full flex flex-col font-sans antialiased">
        <WebVitalsReporter />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
