import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { cleanupExpiredCheckResults } from "@/lib/monitoring/cleanup";
import { verifyCronHeaderSecret } from "@/lib/monitoring/cron-auth";
import { acquireCronLock, releaseCronLock } from "@/lib/monitoring/cron-lock";

export const maxDuration = 30;

const CLEANUP_LOCK_ID = "check-results-cleanup";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

async function handleCleanup(request: Request) {
  let ownerToken: string | null = null;

  try {
    if (!verifyCronHeaderSecret(request)) {
      return jsonNoStore({ success: false, message: "Unauthorized" }, 401);
    }

    await connectDB();
    ownerToken = await acquireCronLock(CLEANUP_LOCK_ID);

    if (!ownerToken) {
      return jsonNoStore({
        success: true,
        message: "Cleanup is already running. Execution skipped.",
        skipped: true,
      });
    }

    const summary = await cleanupExpiredCheckResults();

    return jsonNoStore({
      success: true,
      message: `Deleted ${summary.deletedCount} expired check result(s).`,
      data: summary,
    });
  } catch (error) {
    console.error("[cron:cleanup] Execution failed:", error);
    return jsonNoStore(
      {
        success: false,
        message: "Check-result retention cleanup failed",
      },
      500,
    );
  } finally {
    if (ownerToken) {
      try {
        await releaseCronLock(ownerToken, CLEANUP_LOCK_ID);
      } catch (error) {
        console.error("[cron:cleanup] Lock release error:", error);
      }
    }
  }
}

export async function GET(request: Request) {
  return handleCleanup(request);
}

export async function POST(request: Request) {
  return handleCleanup(request);
}
