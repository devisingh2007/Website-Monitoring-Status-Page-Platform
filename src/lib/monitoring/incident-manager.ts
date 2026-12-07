import connectDB from "../db";
import { Incident, IncidentHistory, Monitor } from "@/models";
import { runWithOptionalTransaction } from "../with-optional-transaction";

interface IncidentManagerOptions {
  monitorId: string;
  monitorStatus: "operational" | "down" | "paused";
  errorMessage?: string | null;
}

export async function manageMonitorIncident({
  monitorId,
  monitorStatus,
  errorMessage,
}: IncidentManagerOptions) {
  await connectDB();

  let action:
    | "incident_created"
    | "existing_incident"
    | "incident_resolved"
    | "no_action" = "no_action";

  let incidentId: string | null = null;

  try {
    await runWithOptionalTransaction(async (session) => {
      const monitorQuery = Monitor.findById(monitorId);
      const monitor = session
        ? await monitorQuery.session(session)
        : await monitorQuery;

      if (!monitor) {
        throw new Error("Monitor not found");
      }

      // Exclude manual incidents so automatic health checks do not auto-resolve them
      const openQuery = Incident.findOne({
        monitorId: monitor._id,
        isManual: { $ne: true },
        status: { $ne: "resolved" },
      });
      const openIncident = session
        ? await openQuery.session(session)
        : await openQuery;

      if (monitorStatus === "down") {
        if (openIncident) {
          action = "existing_incident";
          incidentId = openIncident._id.toString();
          return;
        }

        const [incident] = await Incident.create(
          [
            {
              monitorId: monitor._id,
              title: `${monitor.name} is down`,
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
        incidentId = incident._id.toString();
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
        incidentId = openIncident._id.toString();
      }
    });

    const incident = incidentId ? await Incident.findById(incidentId) : null;

    return {
      action,
      incident,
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
