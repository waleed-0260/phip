import type { HospitalStatus } from "@/lib/types";

const STATUS_STYLES: Record<HospitalStatus, string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-600/20",
  approved: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  rejected: "bg-rose-50 text-rose-800 ring-rose-600/20",
};

export function StatusBadge({ status }: { status: HospitalStatus }) {
  const style = STATUS_STYLES[status] ?? "bg-zinc-100 text-zinc-700 ring-zinc-500/20";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${style}`}
    >
      {status}
    </span>
  );
}
