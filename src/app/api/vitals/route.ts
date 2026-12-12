import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    // Drain request body cleanly without blocking response flush
    await request.arrayBuffer();
  } catch {
    // Ignore malformed or aborted telemetry beacons
  }

  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
