import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ArgusSiteSentinel",
    short_name: "ArgusSentinel",
    description:
      "Monitor websites and APIs, track uptime, and manage incidents with ArgusSiteSentinel.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f9fc",
    theme_color: "#1649d8",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
