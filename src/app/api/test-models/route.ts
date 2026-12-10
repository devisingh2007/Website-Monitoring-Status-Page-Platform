import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import CheckResult from "@/models/CheckResult";
import Incident from "@/models/Incident";
import IncidentHistory from "@/models/IncidentHistory";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const models = {
      project: Project,
      monitor: Monitor,
      checkResult: CheckResult,
      incident: Incident,
      IncidentHistory: IncidentHistory,
    };

    return NextResponse.json({
      success: true,
      message: "All models registered successfully",
      models: Object.fromEntries(
        Object.entries(models).map(([key, model]) => [
          key,
          model.modelName,
        ])
      ),
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Model test error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Model registration failed",
      },
      { status: 500 }
    );
  }
}