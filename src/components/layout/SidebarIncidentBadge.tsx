import { getCurrentUser } from "@/lib/auth/guards";
import { getOpenIncidentCount } from "@/lib/queries/incidents";
import IncidentCountBadge from "./IncidentCountBadge";

/**
 * Streams the open incident count into the client sidebar without blocking the static shell.
 */
export default async function SidebarIncidentBadge() {
  const user = await getCurrentUser();
  if (!user || user.role === "admin") {
    return null;
  }

  const openIncidentCount = await getOpenIncidentCount(user);
  return (
    <IncidentCountBadge
      key={openIncidentCount}
      initialCount={openIncidentCount}
    />
  );
}
