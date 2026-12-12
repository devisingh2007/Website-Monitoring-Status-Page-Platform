import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  reactCompiler: true,
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    workspaceSettings: {
      stale: 60,
      revalidate: 120,
      expire: 240,
    },
    monitorAnalytics: {
      stale: 30,
      revalidate: 60,
      expire: 240,
    },
    incidentsSummary: {
      stale: 30,
      revalidate: 30,
      expire: 240,
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 14400,
  },
  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production"
        ? { exclude: ["error", "warn"] }
        : false,
  },
  experimental: {
    agentFeedback: true,
    turbopackRustReactCompiler: true,
    turbopackGc: true,
    prefetchInlining: true,
    cssChunking: "graph",
    staleTimes: {
      dynamic: 0,
      static: 300,
    },
    useOffline: true,
    webVitalsAttribution: ["CLS", "LCP", "INP"],
    serverComponentsHmrCache: true,
    instrumentationClientRouterTransitionEvents: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        condition: { not: "foreign" },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
