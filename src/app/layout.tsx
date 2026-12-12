import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import WebVitalsReporter from "@/components/telemetry/WebVitalsReporter";
import { getSiteUrl } from "@/lib/seo";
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

const defaultDescription =
  "Monitor websites and APIs, track uptime, and manage incidents with ArgusSiteSentinel.";

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: "ArgusSiteSentinel",
    template: "%s | ArgusSiteSentinel",
  },
  description: defaultDescription,
  openGraph: {
    type: "website",
    siteName: "ArgusSiteSentinel",
    title: "ArgusSiteSentinel",
    description: defaultDescription,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "ArgusSiteSentinel",
    description: defaultDescription,
  },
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
