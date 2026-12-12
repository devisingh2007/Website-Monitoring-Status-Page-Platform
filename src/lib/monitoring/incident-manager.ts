import "server-only";
import mongoose from "mongoose";
import connectDB from "../db";
import Incident, { type IncidentLook } from "@/models/Incident";
import IncidentHistory from "@/models/IncidentHistory";
import Monitor from "@/models/Monitor";
import { runWithOptionalTransaction } from "../with-optional-transaction";

interface IncidentManagerOptions {
  monitorId: string;
  monitorName?: string;
  monitorStatus: "operational" | "down" | "paused";
  errorMessage?: string | null;
}

export type MonitorIncidentAction =
  | "incident_created"
  | "existing_incident"
  | "incident_resolved"
  | "no_action";

export interface MonitorIncidentResult {
  action: MonitorIncidentAction;
  incident: (IncidentLook & { _id: mongoose.Types.ObjectId }) | null;
}

export async function manageMonitorIncident({
  monitorId,
  monitorName,
  monitorStatus,
  errorMessage,
}: IncidentManagerOptions): Promise<MonitorIncidentResult> {
  await connectDB();

  let action:
    | "incident_created"
    | "existing_incident"
    | "incident_resolved"
    | "no_action" = "no_action";

  let resultIncident: (IncidentLook & { _id: mongoose.Types.ObjectId }) | null =
    null;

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
          action = "existing_incident";
          resultIncident = openIncident.toObject();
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

        action = "incident_created";
        resultIncident = incident.toObject();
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

        action = "incident_resolved";
        resultIncident = openIncident.toObject();
      }
    });

    return {
      action,
      incident: resultIncident,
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
