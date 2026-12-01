import { AlertCircle, Clock } from "lucide-react";
import type { HospitalApprovalCode } from "@/lib/api";

type ApprovalNoticeProps = {
  code: HospitalApprovalCode;
  message: string;
  reason?: string | null;
};

export default function ApprovalNotice({
  code,
  message,
  reason,
}: ApprovalNoticeProps) {
  const pending = code === "HOSPITAL_PENDING_APPROVAL";
  const Icon = pending ? Clock : AlertCircle;
  const tone = pending
    ? "border-amber-300 bg-amber-50 text-amber-900"
    : "border-rose-300 bg-rose-50 text-rose-900";

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-md border p-3 text-sm leading-6 ${tone}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-semibold">
          {pending ? "Awaiting administrator approval" : "Registration rejected"}
        </p>
        <p className="mt-1">{message}</p>
        {!pending && reason ? (
          <p className="mt-1">
            <span className="font-semibold">Reason:</span> {reason}
          </p>
        ) : null}
      </div>
    </div>
  );
}
