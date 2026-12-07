import { NextResponse } from "next/server";
import {
  MonitorCheckError,
  runMonitorCheck,
} from "@/lib/monitoring/run-monitor-check";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;

    const result = await runMonitorCheck(id);
    return NextResponse.json({
      success: true,
      message: "Monitor check complete",
      data: result,
    });
  } catch (error) {
    if (error instanceof MonitorCheckError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: error.statusCode },
      );
    }

    const message =
      error instanceof Error ? error.message : "Health check failed";

    console.error("Manual Monitor Check:", error);

    return NextResponse.json(
      {
        success: false,
        message,
      },
      { status: 500 },
    );
  }
}
