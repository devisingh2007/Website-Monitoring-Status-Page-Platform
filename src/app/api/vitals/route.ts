import { NextResponse } from "next/server";
import { z } from "zod";
import { reportWebVital, scrubPii } from "@/lib/observability";

const webVitalSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.enum(["CLS", "FCP", "FID", "INP", "LCP", "TTFB"]),
  value: z.number().finite().nonnegative(),
  delta: z.number().finite().optional(),
  rating: z.enum(["good", "needs-improvement", "poor"]).optional(),
  navigationType: z.string().max(64).optional(),
  navigationURL: z.string().max(512).optional(),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = webVitalSchema.safeParse(raw);

    if (parsed.success) {
      if (parsed.data.rating === "poor") {
        console.warn("[argus:web-vital:poor]", {
          name: parsed.data.name,
          value: Math.round(parsed.data.value * 1000) / 1000,
          navigationType: parsed.data.navigationType,
          navigationURL: parsed.data.navigationURL
            ? scrubPii(parsed.data.navigationURL)
            : undefined,
        });
      }

      await reportWebVital(parsed.data);
    }
  } catch {
    // Ignore malformed or aborted telemetry beacons.
  }

  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
