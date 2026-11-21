import { backendFetch } from "@/lib/backend";
import type { Role } from "@/lib/permissions";

type AuditSession = {
  token: string;
  hospital: { id: number };
  role: Role | null;
  staff: { id: number; name: string } | null;
};

type AuditEvent = {
  action: string;
  entityType: string;
  entityId?: number | null;
  details?: Record<string, unknown>;
};

export async function recordAuditEvent(
  session: AuditSession,
  event: AuditEvent,
): Promise<void> {
  try {
    const response = await backendFetch(
      `/api/hospitals/${session.hospital.id}/audit/events`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify(event),
        cache: "no-store",
      },
    );

    if (!response.ok) {
      console.error(`Failed to write audit event "${event.action}":`, response.status);
    }
  } catch (error) {
    console.error(`Failed to write audit event "${event.action}":`, error);
  }
}

export function recordDenial(
  session: AuditSession,
  permission: string,
  path?: string,
): Promise<void> {
  return recordAuditEvent(session, {
    action: "access.denied",
    entityType: "permission",
    details: {
      permission,
      path: path ?? null,
      role: session.role,
      staffId: session.staff?.id ?? null,
      staffName: session.staff?.name ?? null,
    },
  });
}
