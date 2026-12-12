import { ImageResponse } from "next/og";

export const alt = "ArgusSiteSentinel — Uptime Monitoring & Incident Response";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #1d4ed8 100%)",
          color: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: "28px",
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: "#93c5fd",
          }}
        >
          <div
            style={{
              width: "18px",
              height: "18px",
              borderRadius: "9999px",
              backgroundColor: "#10b981",
            }}
          />
          ArgusSiteSentinel
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              maxWidth: "960px",
            }}
          >
            Website &amp; API Uptime Monitoring Platform
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.4,
              color: "#cbd5e1",
              maxWidth: "820px",
            }}
          >
            Automated health checks, latency analytics, and real-time incident
            tracking for production services.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            fontSize: "20px",
            color: "#e2e8f0",
          }}
        >
          <span>24/7 HTTP Checks</span>
          <span>•</span>
          <span>Incident Timelines</span>
          <span>•</span>
          <span>Response Analytics</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
