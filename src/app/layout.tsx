
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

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
    <html lang="en">
      <body className="min-h-full flex flex-col antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
