import connectDB from "@/lib/db";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import { parseJsonRequest } from "@/lib/auth/route-helpers";
import {
  canAccessProject,
  getAccessibleProjectIds,
} from "@/lib/auth/scoping";
import { Project, Monitor } from "@/models";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    await connectDB();

    const accessibleProjectIds = await getAccessibleProjectIds(auth.user);
    if (accessibleProjectIds !== null && accessibleProjectIds.length === 0) {
      return NextResponse.json(
        {
          success: true,
          count: 0,
          data: [],
        },
        { status: 200 },
      );
    }

    const filter =
      accessibleProjectIds === null
        ? {}
        : { projectId: { $in: accessibleProjectIds } };

    const monitors = await Monitor.find(filter)
      .select(
        "projectId name url type interval timeout expectedStatusCodes status enabled failureCount nextCheckAt lastCheckedAt lastResponseTime createdAt updatedAt",
      )
      .populate("projectId", "name slug")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      {
        success: true,
        count: monitors.length,
        data: monitors,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("GET Monitors Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch monitors",
      },
      { status: 500 },
    );
  }
}
//! interval 5,10,15,20,25,30 minute hi ho sakta hai schema me set kiya hai 

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (!auth.ok) {
      return auth.response;
    }

    const bodyResult = await parseJsonRequest(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    if (
      !bodyResult.data ||
      typeof bodyResult.data !== "object" ||
      Array.isArray(bodyResult.data)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid request body." },
        { status: 400 },
      );
    }

    const body = bodyResult.data as Record<string, unknown>;

    const {
      projectId,
      name,
      url,
      type,
      interval = 300,
      timeout = 10000,
      expectedStatusCodes = [200],
    } = body;

    if (
      typeof projectId !== "string" ||
      typeof name !== "string" ||
      typeof url !== "string" ||
      typeof type !== "string" ||
      !projectId ||
      !name ||
      !url ||
      !type
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Project ID, name, URL and type are required.",
        },
        { status: 400 }
      );
    }

    await connectDB();

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid project ID.",
        },
        { status: 400 }
      );
    }

    const monitorName = String(name).trim();

    if (monitorName.length < 2 || monitorName.length > 100) {
      return NextResponse.json(
        {
          success: false,
          message: "Monitor name must be between 2 and 100 characters.",
        },
        { status: 400 }
      );
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(String(url).trim());
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide a valid URL.",
        },
        { status: 400 }
      );
    }

    if (
      !["http:", "https:"].includes(parsedUrl.protocol) ||
      !parsedUrl.hostname ||
      parsedUrl.username ||
      parsedUrl.password ||
      String(url).trim().length > 2048
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Only valid HTTP and HTTPS URLs are supported.",
        },
        { status: 400 }
      );
    }

    const allowedTypes = ["website", "api"] as const;
    const validatedType = allowedTypes.find((t) => t === type);

    if (!validatedType) {
      return NextResponse.json(
        {
          success: false,
          message: "Monitor type must be website or api.",
        },
        { status: 400 }
      );
    }

    const allowedIntervals = [300, 600, 900, 1200, 1500, 1800];

    if (
      typeof interval !== "number" ||
      !Number.isInteger(interval) ||
      !allowedIntervals.includes(interval)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid interval. Choose between 5 and 30 minutes.",
        },
        { status: 400 }
      );
    }

    if (
      typeof timeout !== "number" ||
      !Number.isInteger(timeout) ||
      timeout < 1000 ||
      timeout > 30000
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Timeout must be between 1000 and 30000 milliseconds.",
        },
        { status: 400 }
      );
    }

    
    if (
      !Array.isArray(expectedStatusCodes) ||
      expectedStatusCodes.length === 0 ||
      expectedStatusCodes.length > 20 ||
      expectedStatusCodes.some(
        (code: unknown) =>
          typeof code !== "number" ||
          !Number.isInteger(code) ||
          code < 200 ||
          code > 599
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Expected status codes must be integers between 200 and 599.",
        },
        { status: 400 }
      );
    }

    const uniqueStatusCodes = [...new Set(expectedStatusCodes as number[])];

    
    const project = await Project.findById(projectId);

    if (!project) {
      return NextResponse.json(
        {
          success: false,
          message: "Project not found.",
        },
        { status: 404 }
      );
    }

    if (!canAccessProject(auth.user, project)) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: You do not have permission to add monitors to this project.",
        },
        { status: 403 }
      );
    }

    if (!project.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Cannot add a monitor to an inactive project.",
        },
        { status: 400 }
      );
    }

    
    const monitor = await Monitor.create({
      projectId: new mongoose.Types.ObjectId(projectId),
      name: monitorName,
      url: parsedUrl.toString(),
      type: validatedType,
      interval,
      timeout,
      expectedStatusCodes: uniqueStatusCodes,
      status: "operational",
      enabled: true,
      failureCount: 0,
      nextCheckAt: new Date(),
      lastCheckedAt: null,
      lastResponseTime: null,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Monitor created successfully.",
        data: monitor,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE MONITOR ERROR:", error);

    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create monitor.",
      },
      { status: 500 }
    );
  }
}
