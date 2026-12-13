import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  compress: true,
  reactCompiler: true,
  cacheComponents: true,
  partialPrefetching: true,
  ...(process.env.DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID
    ? {
        deploymentId:
          process.env.DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID,
      }
    : {}),
  cacheLife: {
    workspaceSettings: {
      stale: 60,
      revalidate: 120,
      expire: 240,
    },
    workspaceData: {
      stale: 60,
      revalidate: 120,
      expire: 240,
    },
    dashboardMetrics: {
      stale: 30,
      revalidate: 30,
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
  async headers() {
    const isDev = process.env.NODE_ENV !== "production";
    const isHttpsOrigin =
      process.env.VERCEL === "1" ||
      Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://"));

    // Static header-based CSP avoids dynamic nonces, which would disable
    // Partial Prerendering (cacheComponents + partialPrefetching).
    // Tradeoff: 'unsafe-inline' stays allowed for Next.js inline hydration/inlineCss
    // styles & scripts; keep external script/connect origins tightly scoped.
    const cspDirectives = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com${isDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' blob: data:",
      "font-src 'self' data:",
      "connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      ...(isHttpsOrigin ? ["upgrade-insecure-requests"] : []),
    ].join("; ");

    const isNonProdDeployment =
      (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") ||
      (process.env.APP_ENV && process.env.APP_ENV !== "production") ||
      process.env.NODE_ENV !== "production";

    const securityHeaders = [
      {
        key: "Content-Security-Policy",
        value: cspDirectives,
      },
      {
        key: "X-Content-Type-Options",
        value: "nosniff",
      },
      {
        key: "X-Frame-Options",
        value: "DENY",
      },
      {
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
      },
      {
        key: "Permissions-Policy",
        value:
          "camera=(), microphone=(), geolocation=(), browsing-topics=(), payment=(), usb=()",
      },
      ...(isNonProdDeployment
        ? [
            {
              key: "X-Robots-Tag",
              value: "noindex, nofollow",
            },
          ]
        : []),
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              key: "Strict-Transport-Security",
              value: "max-age=63072000; includeSubDomains",
            },
          ]
        : []),
    ];

    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source:
          "/:path(.*\\.[0-9a-f]{8,}\\.(?:png|jpg|jpeg|webp|avif|svg|ico|woff2?))",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/ArgusSiteSentinel-logo.png",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/favicon.ico",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  experimental: {
    agentFeedback: true,
    turbopackRustReactCompiler: true,
    turbopackGc: true,
    prefetchInlining: true,
    cssChunking: "graph",
    inlineCss: true,
    staleTimes: {
      dynamic: 30,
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

export default withBundleAnalyzer(nextConfig);
