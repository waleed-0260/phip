import { redirect } from "next/navigation";
import { recordDenial } from "@/lib/audit";
import { can, ForbiddenError, type Permission, type Role } from "@/lib/permissions";
import { getSession } from "@/lib/server-api";

export type GuardMode = "page" | "action";

export class UnauthorizedError extends Error {
  readonly name = "UnauthorizedError";

  constructor() {
    super("Authentication is required.");
    Object.setPrototypeOf(this, UnauthorizedError.prototype);
  }
}

export async function currentRole(): Promise<Role | null> {
  const session = await getSession();
  return session?.role ?? null;
}

export async function requirePermission(
  permission: Permission,
  mode: GuardMode = "page",
  context?: { path?: string },
) {
  const session = await getSession();

  if (!session) {
    if (mode === "page") {
      redirect("/login");
    }
    throw new UnauthorizedError();
  }

  if (!can(session.role, permission)) {
    await recordDenial(session, permission, context?.path);
    if (mode === "page") {
      redirect("/dashboard/forbidden");
    }
    throw new ForbiddenError(session.role, permission);
  }

  return session;
}

export { ForbiddenError };
