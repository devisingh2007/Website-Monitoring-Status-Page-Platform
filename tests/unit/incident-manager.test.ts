import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import mongoose from "mongoose";
import {
  clearMemoryMongo,
  startMemoryMongo,
  stopMemoryMongo,
} from "../helpers/mongo";

vi.mock("@/lib/db", () => ({
  default: startMemoryMongo,
}));

import { manageMonitorIncident } from "@/lib/monitoring/incident-manager";
import Incident from "@/models/Incident";
import IncidentHistory from "@/models/IncidentHistory";
import Monitor from "@/models/Monitor";

describe("incident-manager automation", () => {
  beforeAll(async () => {
    await startMemoryMongo();
  });

  afterEach(async () => {
    await clearMemoryMongo();
  });

  afterAll(async () => {
    await stopMemoryMongo();
  });

  it("opens, deduplicates, and resolves automatic incidents cleanly", async () => {
    const monitor = await Monitor.create({
      projectId: new mongoose.Types.ObjectId(),
      name: "Checkout API",
      url: "https://example.com/checkout",
      type: "api",
    });

    const healthyFirst = await manageMonitorIncident({
      monitorId: monitor._id.toString(),
      monitorName: monitor.name,
      monitorStatus: "operational",
    });
    expect(healthyFirst.action).toBe("no_action");

    const opened = await manageMonitorIncident({
      monitorId: monitor._id.toString(),
      monitorName: monitor.name,
      monitorStatus: "down",
      errorMessage: "HTTP 503 Service Unavailable",
    });
    expect(opened.action).toBe("incident_created");
    expect(opened.incident?.title).toBe("Checkout API is down");
    expect(opened.incident?.isManual).toBe(false);

    const duplicateDown = await manageMonitorIncident({
      monitorId: monitor._id.toString(),
      monitorName: monitor.name,
      monitorStatus: "down",
    });
    expect(duplicateDown.action).toBe("existing_incident");
    expect(await Incident.countDocuments({ monitorId: monitor._id })).toBe(1);

    const resolved = await manageMonitorIncident({
      monitorId: monitor._id.toString(),
      monitorName: monitor.name,
      monitorStatus: "operational",
    });
    expect(resolved.action).toBe("incident_resolved");
    expect(resolved.incident?.status).toBe("resolved");
    expect(resolved.incident?.resolvedAt).toBeTruthy();

    const historyEntries = await IncidentHistory.find({
      incidentId: opened.incident?._id,
    }).lean();
    expect(historyEntries).toHaveLength(2);
  });

  it("never auto-resolves manual incidents", async () => {
    const monitorId = new mongoose.Types.ObjectId();
    const manual = await Incident.create({
      monitorId,
      title: "Scheduled DB migration",
      description: "Manual incident created by operator",
      severity: "minor",
      status: "investigating",
      isManual: true,
    });

    const result = await manageMonitorIncident({
      monitorId: monitorId.toString(),
      monitorName: "Billing DB",
      monitorStatus: "operational",
    });

    expect(result.action).toBe("no_action");
    const refreshed = await Incident.findById(manual._id).lean();
    expect(refreshed?.status).toBe("investigating");
  });
});
