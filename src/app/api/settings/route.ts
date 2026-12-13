import { revalidateTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { enforceMutationRateLimit } from "@/lib/auth/rate-limit";
import connectDB from "@/lib/db";
import { getWorkspaceSettingsPayload } from "@/lib/queries/settings";
import { enforceSameOrigin } from "@/lib/security/same-origin";
import Settings, { SETTINGS_ID } from "@/models/Settings";

const ALLOWED_INTERVALS = [300, 600, 900, 1200, 1500, 1800] as const;
const ALLOWED_RETENTION_DAYS = [7, 14, 30, 60, 90] as const;
const ALLOWED_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "Europe/London",
  "Asia/Singapore",
] as const;

const updateSettingsSchema = z
  .object({
    workspaceName: z
      .string()
      .trim()
      .min(2, "Workspace name must be at least 2 characters.")
      .max(100, "Workspace name cannot exceed 100 characters.")
      .optional(),
    timezone: z.enum(ALLOWED_TIMEZONES).optional(),
    defaultInterval: z
      .number()
      .int()
      .refine(
        (value) => (ALLOWED_INTERVALS as readonly number[]).includes(value),
        "Interval must be between 5 and 30 minutes.",
      )
      .optional(),
    defaultTimeout: z
      .number()
      .int()
      .min(1000, "Timeout must be at least 1000 ms.")
      .max(30000, "Timeout cannot exceed 30000 ms.")
      .optional(),
    defaultExpectedStatusCodes: z
      .array(z.number().int().min(200).max(599))
      .min(1, "Provide at least one expected HTTP status code.")
      .max(20, "Maximum 20 expected status codes allowed.")
      .optional(),
    failureThreshold: z
      .number()
      .int()
      .min(1, "Failure threshold must be at least 1.")
      .max(10, "Failure threshold cannot exceed 10.")
      .optional(),
    responseTimeThresholdMs: z
      .number()
      .int()
      .min(100, "Response time threshold must be at least 100 ms.")
      .max(30000, "Response time threshold cannot exceed 30000 ms.")
      .nullable()
      .optional(),
    retentionDays: z
      .number()
      .int()
      .refine(
        (value) =>
          (ALLOWED_RETENTION_DAYS as readonly number[]).includes(value),
        "Retention period must be 7, 14, 30, 60, or 90 days.",
      )
      .optional(),
    emailAlertsEnabled: z.boolean().optional(),
    alertEmail: z.string().trim().toLowerCase().max(254).optional(),
    notifyOnDown: z.boolean().optional(),
    notifyOnRecovery: z.boolean().optional(),
    maintenanceMode: z.boolean().optional(),
    maintenanceMessage: z
      .string()
      .trim()
      .max(300, "Maintenance message cannot exceed 300 characters.")
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (Object.keys(data).length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "No valid settings fields provided.",
      });
      return;
    }

    if (data.alertEmail && !z.email().safeParse(data.alertEmail).success) {
      ctx.addIssue({
        code: "custom",
        path: ["alertEmail"],
        message: "Please enter a valid alert email address.",
      });
    }

    if (data.emailAlertsEnabled && !data.alertEmail) {
      ctx.addIssue({
        code: "custom",
        path: ["alertEmail"],
        message: "Alert email is required when email alerts are enabled.",
      });
    }
  });

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const payload = await getWorkspaceSettingsPayload();

    return NextResponse.json(
      {
        success: true,
        ...payload,
      },
      { status: 200 },
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("GET Settings Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to load application settings",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const csrfError = enforceSameOrigin(request);
    if (csrfError) {
      return csrfError;
    }

    const auth = await requireAdmin();
    if (!auth.ok) {
      return auth.response;
    }

    const rateLimitError = await enforceMutationRateLimit({
      scope: "settings-update",
      identifier: auth.user.id,
      limit: 30,
      windowMs: 60_000,
    });
    if (rateLimitError) {
      return rateLimitError;
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const parsed = updateSettingsSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message ?? "Invalid settings input",
        },
        { status: 400 },
      );
    }

    await connectDB();

    const updatePayload = {
      ...parsed.data,
      ...(parsed.data.defaultExpectedStatusCodes
        ? {
            defaultExpectedStatusCodes: [
              ...new Set(parsed.data.defaultExpectedStatusCodes),
            ],
          }
        : {}),
    };

    const needsEmailMergeCheck =
      updatePayload.emailAlertsEnabled !== false &&
      updatePayload.alertEmail === undefined &&
      (updatePayload.emailAlertsEnabled === true ||
        Object.keys(updatePayload).length > 0);

    if (needsEmailMergeCheck) {
      const existingEmailConfig = await Settings.findById(SETTINGS_ID)
        .select("emailAlertsEnabled alertEmail")
        .lean();
      const mergedEmailEnabled =
        updatePayload.emailAlertsEnabled ??
        existingEmailConfig?.emailAlertsEnabled ??
        false;
      const mergedAlertEmail =
        updatePayload.alertEmail ?? existingEmailConfig?.alertEmail ?? "";

      if (mergedEmailEnabled && !mergedAlertEmail) {
        return NextResponse.json(
          {
            success: false,
            message: "Alert email is required when email alerts are enabled.",
          },
          { status: 400 },
        );
      }
    }

    const updated = await Settings.findByIdAndUpdate(
      SETTINGS_ID,
      { $set: updatePayload },
      { upsert: true, new: true, runValidators: true },
    ).lean();

    revalidateTag("workspace-settings", { expire: 0 });

    return NextResponse.json(
      {
        success: true,
        message: "Settings saved successfully",
        data: updated,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("PATCH Settings Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to save application settings",
      },
      { status: 500 },
    );
  }
}
