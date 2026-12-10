import type { AuthenticatedUser } from "@/lib/auth/guards";
import { getAccessibleMonitorIds } from "@/lib/auth/scoping";
import connectDB from "@/lib/db";
import { Incident } from "@/models";

export const OPEN_INCIDENT_STATUSES = [
  "investigating",
  "identified",
  "monitoring",
] as const;

/**
 * Counts active (non-resolved) incidents accessible to the given user.
 */
export async function getOpenIncidentCount(
  user: AuthenticatedUser,
): Promise<number> {
  await connectDB();

  const monitorIds = await getAccessibleMonitorIds(user);
  if (monitorIds !== null && monitorIds.length === 0) {
    return 0;
  }

  return Incident.countDocuments({
    ...(monitorIds !== null ? { monitorId: { $in: monitorIds } } : {}),
    status: { $in: [...OPEN_INCIDENT_STATUSES] },
  });
}
