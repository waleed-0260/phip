"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ApiError,
  deleteStaffUser,
  updateStaffRole,
} from "@/lib/api";
import { buttonStyles } from "@/components/ButtonLink";
import { inputClass } from "@/components/FormField";
import { formatRole } from "@/lib/format";
import type { Role, StaffUser } from "@/lib/types";

export default function StaffRoleRow({
  user,
  roles,
  currentStaffId,
}: {
  user: StaffUser;
  roles: Role[];
  currentStaffId: number | null;
}) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(user.role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isInactive = user.status === "inactive";
  const isSelf = currentStaffId === user.id;

  const onSave = async () => {
    if (role === user.role) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await updateStaffRole(user.id, role);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to update this role. Please try again.",
      );
      setRole(user.role);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    if (
      !window.confirm(
        `Remove access for ${user.name}? Their account will be deactivated immediately.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await deleteStaffUser(user.id);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to deactivate this account. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {isInactive ? (
          <span className="text-xs font-semibold text-green-70">Inactive</span>
        ) : (
          <>
            <select
              aria-label={`Role for ${user.name}`}
              value={role}
              disabled={busy}
              onChange={(event) => setRole(event.target.value as Role)}
              className={`${inputClass} w-auto min-w-32 py-2 text-xs`}
            >
              {roles.map((option) => (
                <option key={option} value={option}>
                  {formatRole(option)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy || role === user.role}
              onClick={onSave}
              className={buttonStyles("solid", "px-3 py-2 text-xs disabled:opacity-50")}
            >
              Save
            </button>
            <button
              type="button"
              disabled={busy || isSelf}
              onClick={onDelete}
              title={isSelf ? "You cannot deactivate your own account" : undefined}
              className={buttonStyles("outline", "px-3 py-2 text-xs disabled:opacity-50")}
            >
              Delete
            </button>
          </>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-right text-xs font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
