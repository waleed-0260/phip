export type Role = "admin" | "doctor" | "data_entry";

export type Permission =
  | "dashboard:view"
  | "patient:read"
  | "patient:write"
  | "record:read"
  | "record:write"
  | "prescription:read"
  | "prescription:write"
  | "share:request"
  | "share:manage"
  | "audit:read"
  | "roles:manage"
  | "hospital:manage";

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: [
    "dashboard:view",
    "patient:read",
    "patient:write",
    "record:read",
    "record:write",
    "prescription:read",
    "prescription:write",
    "share:request",
    "share:manage",
    "audit:read",
    "roles:manage",
    "hospital:manage",
  ],
  doctor: [
    "dashboard:view",
    "patient:read",
    "record:read",
    "record:write",
    "prescription:read",
    "prescription:write",
    "share:request",
  ],
  data_entry: ["dashboard:view", "patient:read", "patient:write"],
};

export class ForbiddenError extends Error {
  readonly name = "ForbiddenError";
  readonly role: Role | null;
  readonly permission: Permission;

  constructor(role: Role | null, permission: Permission) {
    super(
      role
        ? `Role "${role}" does not have permission "${permission}".`
        : `No active role has permission "${permission}".`,
    );
    this.role = role;
    this.permission = permission;
    Object.setPrototypeOf(this, ForbiddenError.prototype);
  }
}

export function can(
  role: Role | null | undefined,
  permission: Permission,
): boolean {
  if (!role) {
    return false;
  }

  return ROLE_PERMISSIONS[role].includes(permission);
}

export function assertCan(
  role: Role | null | undefined,
  permission: Permission,
): void {
  if (!can(role, permission)) {
    throw new ForbiddenError(role ?? null, permission);
  }
}
