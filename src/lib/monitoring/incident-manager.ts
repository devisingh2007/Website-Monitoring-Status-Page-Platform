import "server-only";
import mongoose from "mongoose";
import connectDB from "../db";
import Incident, { type IncidentLook } from "@/models/Incident";
import IncidentHistory from "@/models/IncidentHistory";
import Monitor from "@/models/Monitor";
import Settings, { SETTINGS_ID } from "@/models/Settings";
import { sendIncidentAlertEmail } from "../notifications";
import { runWithOptionalTransaction } from "../with-optional-transaction";

interface IncidentManagerOptions {
  monitorId: string;
  monitorName?: string;
  monitorStatus: "operational" | "down" | "paused";
  errorMessage?: string | null;
}

export type MonitorIncidentAction =
  "incident_created" | "existing_incident" | "incident_resolved" | "no_action";

export interface MonitorIncidentResult {
  action: MonitorIncidentAction;
  incident: (IncidentLook & { _id: mongoose.Types.ObjectId }) | null;
  maintenanceSuppressed?: boolean;
}

async function dispatchDeduplicatedIncidentAlert(options: {
  action: MonitorIncidentAction;
  incident: (IncidentLook & { _id: mongoose.Types.ObjectId }) | null;
  monitorName: string;
  errorMessage?: string | null;
  settings: {
    workspaceName?: string;
    emailAlertsEnabled?: boolean;
    alertEmail?: string;
    notifyOnDown?: boolean;
    notifyOnRecovery?: boolean;
  } | null;
}) {
  const { action, incident, monitorName, errorMessage, settings } = options;
  if (!incident || !settings?.emailAlertsEnabled || !settings.alertEmail) {
    return;
  }

  const isDownEvent =
    action === "incident_created" && settings.notifyOnDown !== false;
  const isRecoveryEvent =
    action === "incident_resolved" && settings.notifyOnRecovery !== false;

  if (!isDownEvent && !isRecoveryEvent) {
    return;
  }

  const field = isDownEvent ? "downAlertSentAt" : "recoveryAlertSentAt";
  const claimed = await Incident.findOneAndUpdate(
    { _id: incident._id, [field]: null },
    { $set: { [field]: new Date() } },
    { returnDocument: "after", projection: { _id: 1 } },
  ).lean();

  if (!claimed) {
    return;
  }

  // Never block health checks or cron loop on outbound email delivery
  void sendIncidentAlertEmail({
    to: settings.alertEmail,
    event: isDownEvent ? "down" : "recovery",
    workspaceName: settings.workspaceName || "ArgusSiteSentinel",
    monitorName,
    incidentTitle: incident.title,
    details:
      errorMessage ||
      incident.description ||
      "Automatic health check threshold reached.",
  }).catch((err) => {
    console.error("[notifications] Unhandled incident alert error:", err);
  });
}

export async function manageMonitorIncident({
  monitorId,
  monitorName,
  monitorStatus,
  errorMessage,
}: IncidentManagerOptions): Promise<MonitorIncidentResult> {
  await connectDB();

  const settings = await Settings.findById(SETTINGS_ID)
    .select(
      "maintenanceMode workspaceName emailAlertsEnabled alertEmail notifyOnDown notifyOnRecovery",
    )
    .lean();

  if (settings?.maintenanceMode) {
    return {
      action: "no_action",
      incident: null,
      maintenanceSuppressed: true,
    };
  }

  const state: {
    action: MonitorIncidentAction;
    incident: (IncidentLook & { _id: mongoose.Types.ObjectId }) | null;
  } = {
    action: "no_action",
    incident: null,
  };

  try {
    await runWithOptionalTransaction(async (session) => {
      const monitorObjectId = new mongoose.Types.ObjectId(monitorId);

      // Exclude manual incidents so automatic health checks do not auto-resolve them
      const openQuery = Incident.findOne({
        monitorId: monitorObjectId,
        isManual: { $ne: true },
        status: { $ne: "resolved" },
      });
      const openIncident = session
        ? await openQuery.session(session)
        : await openQuery;

      if (monitorStatus === "down") {
        if (openIncident) {
          state.action = "existing_incident";
          state.incident = openIncident.toObject();
          return;
        }

        let resolvedMonitorName = monitorName;
        if (!resolvedMonitorName) {
          const monitorQuery = Monitor.findById(monitorObjectId)
            .select("name")
            .lean();
          const monitor = session
            ? await monitorQuery.session(session)
            : await monitorQuery;
          if (!monitor) {
            throw new Error("Monitor not found");
          }
          resolvedMonitorName = monitor.name;
        }

        const [incident] = await Incident.create(
          [
            {
              monitorId: monitorObjectId,
              title: `${resolvedMonitorName} is down`,
              description:
                errorMessage || "Monitor failed consecutive health checks",
              severity: "critical",
              status: "investigating",
              isManual: false,
            },
          ],
          session ? { session } : undefined,
        );

        await IncidentHistory.create(
          [
            {
              incidentId: incident._id,
              message:
                "Incident automatically created after consecutive health check failures.",
              status: "investigating",
            },
          ],
          session ? { session } : undefined,
        );

        state.action = "incident_created";
        state.incident = incident.toObject();
        return;
      }

      if (monitorStatus === "operational" && openIncident) {
        openIncident.status = "resolved";
        openIncident.resolvedAt = new Date();

        await openIncident.save(session ? { session } : undefined);

        await IncidentHistory.create(
          [
            {
              incidentId: openIncident._id,
              message: "Monitor recovered. Service is operational again.",
              status: "resolved",
            },
          ],
          session ? { session } : undefined,
        );

        state.action = "incident_resolved";
        state.incident = openIncident.toObject();
      }
    });

    if (
      (state.action === "incident_created" ||
        state.action === "incident_resolved") &&
      state.incident
    ) {
      await dispatchDeduplicatedIncidentAlert({
        action: state.action,
        incident: state.incident,
        monitorName:
          monitorName || state.incident.title.replace(/ is down$/, ""),
        errorMessage,
        settings,
      });
    }

    return {
      action: state.action,
      incident: state.incident,
    };
  } catch (error) {
    const mongoError = error as {
      code?: number;
      keyPattern?: Record<string, unknown>;
    };

    if (mongoError.code === 11000 && mongoError.keyPattern?.monitorId) {
      const existingIncident = await Incident.findOne({
        monitorId,
        isManual: { $ne: true },
        status: {
          $in: ["investigating", "identified", "monitoring"],
        },
      });

      if (existingIncident) {
        return {
          action: "existing_incident" as const,
          incident: existingIncident,
        };
      }
    }

    throw error;
  }
}
