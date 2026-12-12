import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import mongoose from "mongoose";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import {
  canAccessProjectById,
  checkMonitorAccess,
  getAccessibleMonitorIds,
} from "@/lib/auth/scoping";
import connectDB from "@/lib/db";
import Incident from "@/models/Incident";
import IncidentHistory from "@/models/IncidentHistory";
import Monitor from "@/models/Monitor";
import Project from "@/models/Project";
import type { UserRole } from "@/models/User";
import type {
  Incident as IncidentDto,
  IncidentMonitor,
  IncidentSeverity,
  IncidentStatus,
  Pagination,
} from "@/types/incident";

export const OPEN_INCIDENT_STATUSES = [
  "investigating",
  "identified",
  "monitoring",
] as const;

const ALLOWED_LIST_STATUSES = [
  "investigating",
  "identified",
  "monitoring",
  "resolved",
  "open",
];

const ALLOWED_SEVERITIES = ["minor", "major", "critical"];

export interface SerializedIncidentHistory {
  _id: string;
  incidentId?: string;
  message: string;
  status: IncidentStatus | null;
  createdAt: string;
  updatedAt?: string;
}

interface PopulatedIncidentMonitorDoc {
  _id: mongoose.Types.ObjectId;
  name: string;
  url: string;
  type: "website" | "api";
  status: string;
  projectId?: mongoose.Types.ObjectId;
}

interface RawIncidentDoc {
  _id: mongoose.Types.ObjectId;
  monitorId: PopulatedIncidentMonitorDoc | mongoose.Types.ObjectId | null;
  title: string;
  description: string;
  status: IncidentStatus;
  severity: IncidentSeverity;
  isManual?: boolean;
  startedAt: Date;
  resolvedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

function serializeIncident(doc: RawIncidentDoc): IncidentDto {
  const populatedMonitor =
    doc.monitorId &&
    typeof doc.monitorId === "object" &&
    "name" in doc.monitorId
      ? doc.monitorId
      : null;

  const monitorDto: IncidentMonitor | null = populatedMonitor
    ? {
        _id: populatedMonitor._id.toString(),
        name: populatedMonitor.name,
        url: populatedMonitor.url,
        type: populatedMonitor.type,
        status: populatedMonitor.status,
      }
    : null;

  return {
    _id: doc._id.toString(),
    title: doc.title,
    description: doc.description,
    status: doc.status,
    severity: doc.severity,
    isManual: doc.isManual,
    startedAt: new Date(doc.startedAt).toISOString(),
    resolvedAt: doc.resolvedAt ? new Date(doc.resolvedAt).toISOString() : null,
    monitorId: monitorDto,
  };
}

async function getCachedOpenIncidentCount(
  userId: string,
  role: UserRole,
): Promise<number> {
  "use cache";
  cacheLife("incidentsSummary");
  cacheTag("incidents", `incidents-user-${userId}`);

  await connectDB();

  if (role === "admin") {
    return Incident.countDocuments({
      status: { $in: [...OPEN_INCIDENT_STATUSES] },
    });
  }

  const projects = await Project.find({
    userId: new mongoose.Types.ObjectId(userId),
  })
    .select("_id")
    .lean();

  if (projects.length === 0) {
    return 0;
  }

  const monitors = await Monitor.find({
    projectId: { $in: projects.map((project) => project._id) },
  })
    .select("_id")
    .lean();

  if (monitors.length === 0) {
    return 0;
  }

  return Incident.countDocuments({
    monitorId: { $in: monitors.map((monitor) => monitor._id) },
    status: { $in: [...OPEN_INCIDENT_STATUSES] },
  });
}

/**
 * Counts active (non-resolved) incidents accessible to the given user.
 */
export async function getOpenIncidentCount(
  user: AuthenticatedUser,
): Promise<number> {
  return getCachedOpenIncidentCount(user.id, user.role);
}

export type IncidentsListResult =
  | {
      ok: true;
      pagination: Pagination;
      data: IncidentDto[];
      generatedAt: number;
    }
  | {
      ok: false;
      status: 400 | 403 | 404;
      message: string;
      generatedAt: number;
    };

/**
 * Queries paginated incidents filtered by monitor, status, and severity with ownership scoping.
 */
export async function getIncidentsList(
  user: AuthenticatedUser,
  {
    monitorId = null,
    status = null,
    severity = null,
    page = 1,
    limit = 10,
    countOnly = false,
  }: {
    monitorId?: string | null;
    status?: string | null;
    severity?: string | null;
    page?: number;
    limit?: number;
    countOnly?: boolean;
  } = {},
): Promise<IncidentsListResult> {
  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 100
  ) {
    return {
      ok: false,
      status: 400,
      message: "Invalid pagination parameters",
      generatedAt: Date.now(),
    };
  }

  if (monitorId && !mongoose.Types.ObjectId.isValid(monitorId)) {
    return {
      ok: false,
      status: 400,
      message: "Invalid monitor ID",
      generatedAt: Date.now(),
    };
  }

  if (status && !ALLOWED_LIST_STATUSES.includes(status)) {
    return {
      ok: false,
      status: 400,
      message: "Invalid incident status",
      generatedAt: Date.now(),
    };
  }

  if (severity && !ALLOWED_SEVERITIES.includes(severity)) {
    return {
      ok: false,
      status: 400,
      message: "Invalid incident severity",
      generatedAt: Date.now(),
    };
  }

  await connectDB();

  const filter: Record<string, unknown> = {};

  if (monitorId) {
    const access = await checkMonitorAccess(user, monitorId);
    if (!access.exists) {
      return {
        ok: false,
        status: 404,
        message: "Monitor not found",
        generatedAt: Date.now(),
      };
    }
    if (!access.allowed) {
      return {
        ok: false,
        status: 403,
        message: "Forbidden: You do not have access to this monitor's incidents",
        generatedAt: Date.now(),
      };
    }
    filter.monitorId = new mongoose.Types.ObjectId(monitorId);
  } else {
    const accessibleMonitorIds = await getAccessibleMonitorIds(user);
    if (accessibleMonitorIds !== null) {
      if (accessibleMonitorIds.length === 0) {
        return {
          ok: true,
          pagination: { total: 0, page, limit, totalPages: 0 },
          data: [],
          generatedAt: Date.now(),
        };
      }
      filter.monitorId = { $in: accessibleMonitorIds };
    }
  }

  if (status === "open") {
    filter.status = { $in: [...OPEN_INCIDENT_STATUSES] };
  } else if (status) {
    filter.status = status;
  }

  if (severity) {
    filter.severity = severity;
  }

  if (countOnly) {
    const total = await Incident.countDocuments(filter);
    return {
      ok: true,
      pagination: {
        total,
        page: 1,
        limit: 1,
        totalPages: Math.ceil(total),
      },
      data: [],
      generatedAt: Date.now(),
    };
  }

  const skip = (page - 1) * limit;

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .select(
        "monitorId title description status severity isManual startedAt resolvedAt createdAt updatedAt",
      )
      .populate("monitorId", "name url type status")
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<RawIncidentDoc[]>(),
    Incident.countDocuments(filter),
  ]);

  return {
    ok: true,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
    data: incidents.map((incident) => serializeIncident(incident)),
    generatedAt: Date.now(),
  };
}

export type IncidentDetailsResult =
  | {
      ok: true;
      incident: IncidentDto;
      history: SerializedIncidentHistory[];
      generatedAt: number;
    }
  | {
      ok: false;
      status: 400 | 403 | 404;
      message: string;
      generatedAt: number;
    };

/**
 * Loads an incident and optionally its chronological timeline history after access checks.
 */
export async function getIncidentDetails(
  user: AuthenticatedUser,
  incidentId: string,
  includeHistory = true,
): Promise<IncidentDetailsResult> {
  if (!mongoose.Types.ObjectId.isValid(incidentId)) {
    return {
      ok: false,
      status: 400,
      message: "Invalid incident ID",
      generatedAt: Date.now(),
    };
  }

  await connectDB();

  const incidentPromise = Incident.findById(incidentId)
    .populate("monitorId", "name url type status projectId")
    .lean<RawIncidentDoc | null>();

  const historyPromise = includeHistory
    ? IncidentHistory.find({ incidentId })
        .select("incidentId message status createdAt updatedAt")
        .sort({ createdAt: 1 })
        .lean()
    : Promise.resolve([]);

  const [incident, rawHistory] = await Promise.all([
    incidentPromise,
    historyPromise,
  ]);

  if (!incident) {
    return {
      ok: false,
      status: 404,
      message: "Incident not found",
      generatedAt: Date.now(),
    };
  }

  if (user.role !== "admin") {
    const populatedMonitor = incident.monitorId as
      | PopulatedIncidentMonitorDoc
      | mongoose.Types.ObjectId
      | null;

    let allowed = false;
    if (
      populatedMonitor &&
      typeof populatedMonitor === "object" &&
      "projectId" in populatedMonitor &&
      populatedMonitor.projectId
    ) {
      allowed = await canAccessProjectById(user, populatedMonitor.projectId);
    } else if (populatedMonitor) {
      const rawMonitorId =
        typeof populatedMonitor === "object" &&
        "_id" in populatedMonitor &&
        populatedMonitor._id
          ? populatedMonitor._id
          : populatedMonitor;
      const access = rawMonitorId
        ? await checkMonitorAccess(user, rawMonitorId.toString())
        : { exists: false as const };
      allowed = access.exists && access.allowed;
    }

    if (!allowed) {
      return {
        ok: false,
        status: 403,
        message: "Forbidden: You do not have access to this incident",
        generatedAt: Date.now(),
      };
    }
  }

  return {
    ok: true,
    incident: serializeIncident(incident),
    history: rawHistory.map((item) => ({
      _id: item._id.toString(),
      incidentId: item.incidentId.toString(),
      message: item.message,
      status: item.status ?? null,
      createdAt: new Date(item.createdAt).toISOString(),
      updatedAt: item.updatedAt
        ? new Date(item.updatedAt).toISOString()
        : undefined,
    })),
    generatedAt: Date.now(),
  };
}
