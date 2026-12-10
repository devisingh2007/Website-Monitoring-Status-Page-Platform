
import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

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
        {children}
        <Analytics />
      </body>
    </html>
  );
}
