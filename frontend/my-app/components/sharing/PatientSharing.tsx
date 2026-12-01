"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { buttonStyles } from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import StatusBadge from "@/components/dashboard/StatusBadge";
import {
  ApiError,
  cancelShareBatch,
  getPatientPrescriptions,
  getShareStatus,
  requestShareFromHospital,
  type ShareStatusResponse,
} from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";
import { broadcastShareChanged, hospitalLabel, subscribeToShareChanges } from "@/lib/sharing";
import type { Prescription } from "@/lib/types";
import ShareHistoryDialog from "./ShareHistoryDialog";

export default function PatientSharing({
  patientId,
  initialPrescriptions,
  canRequest,
  isSharedPatient = false,
  sourceHospitalName = null,
}: {
  patientId: string;
  initialPrescriptions: Prescription[];
  canRequest: boolean;
  isSharedPatient?: boolean;
  sourceHospitalName?: string | null;
}) {
  const [status, setStatus] = useState<ShareStatusResponse | null>(null);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(initialPrescriptions);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState<number | "cancel" | null>(null);
  const [error, setError] = useState("");
  const refreshInFlight = useRef(false);
  const refreshQueued = useRef(false);
  const refreshRef = useRef<() => Promise<void>>(async () => {});

  const refresh = useCallback(async () => {
    if (refreshInFlight.current) {
      refreshQueued.current = true;
      return;
    }
    refreshInFlight.current = true;
    try {
      const [statusData, prescriptionData] = await Promise.all([
        isSharedPatient ? Promise.resolve(null) : getShareStatus(patientId),
        getPatientPrescriptions(patientId),
      ]);
      setStatus(statusData);
      setPrescriptions(prescriptionData.prescriptions);
      setError("");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isSharedPatient
            ? "Unable to refresh prescriptions."
            : "Unable to refresh sharing status."
      );
    } finally {
      refreshInFlight.current = false;
      if (refreshQueued.current) {
        refreshQueued.current = false;
        void refreshRef.current();
      }
    }
  }, [patientId, isSharedPatient]);

  useEffect(() => {
    refreshRef.current = refresh;
    const initial = window.setTimeout(() => void refresh(), 0);
    const unsubscribe = subscribeToShareChanges(() => void refresh());
    return () => {
      window.clearTimeout(initial);
      unsubscribe();
    };
  }, [refresh]);

  async function cancelPending(batchId: string) {
    setBusy("cancel");
    setError("");
    try {
      await cancelShareBatch(batchId);
      broadcastShareChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to cancel requests.");
    } finally {
      setBusy(null);
    }
  }

  async function requestAgain(hospitalId: number) {
    setBusy(hospitalId);
    setError("");
    try {
      await requestShareFromHospital(patientId, hospitalId, "");
      broadcastShareChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to request access.");
    } finally {
      setBusy(null);
    }
  }

  const pendingBatch = status?.hospitals.find(
    (hospital) => hospital.status === "pending" && hospital.batchId
  )?.batchId;
  const awaitingResponses = !isSharedPatient && status
    ? status.summary.pending + status.summary.not_requested > 0
    : false;

  return (
    <div className="space-y-6">
      {error ? (
        <p role="alert" className="text-sm font-semibold text-green">
          {error}
        </p>
      ) : null}
      {!isSharedPatient ? (
      <Card
        title="Sharing status"
        description={
          status && status.summary.total > 0
            ? `${status.summary.shared} of ${status.summary.total} hospitals shared, ${status.summary.pending} pending, ${status.summary.rejected} rejected.`
            : "No other hospitals are linked to this patient."
        }
      >
        {status && status.hospitals.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                  <th scope="col" className="pb-3 pr-4">Hospital</th>
                  <th scope="col" className="px-4 pb-3">Status</th>
                  <th scope="col" className="px-4 pb-3">Expires</th>
                  <th scope="col" className="pb-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-green-15">
                {status.hospitals.map((hospital, index) => (
                  <tr key={hospital.hospitalId}>
                    <td className="py-3 pr-4 font-semibold text-green">
                      {hospitalLabel(hospital.hospitalName, index)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={hospital.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-green-70">
                      {hospital.expiresAt ? formatDateTime(hospital.expiresAt) : "—"}
                    </td>
                    <td className="py-3 pl-4 text-right">
                      {canRequest &&
                      ["rejected", "revoked", "expired", "not_requested"].includes(
                        hospital.status
                      ) ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void requestAgain(hospital.hospitalId)}
                          className="text-sm font-semibold text-green underline underline-offset-4 disabled:opacity-60"
                        >
                          Request again
                        </button>
                      ) : (
                        <span className="text-xs text-green-70">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-green-70">No share requests yet.</p>
        )}
        {pendingBatch && canRequest ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-green-15 pt-4">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void cancelPending(pendingBatch)}
              className={buttonStyles("outline", "px-3 py-2 disabled:opacity-60")}
            >
              {busy === "cancel" ? "Cancelling…" : "Cancel pending requests"}
            </button>
          </div>
        ) : null}
       </Card>
      ) : null}

      <Card
        title="Prescriptions"
        description={
          isSharedPatient
            ? `Shared from ${sourceHospitalName || "a partner hospital"}. You can add new prescriptions; existing prescriptions from that hospital are read-only.`
            : `${prescriptions.length} prescription${prescriptions.length === 1 ? "" : "s"} for this patient.`
        }
        actions={
          canRequest && !isSharedPatient ? (
            <button
              type="button"
              className={buttonStyles("solid", "px-3 py-2")}
              onClick={() => setDialogOpen(true)}
            >
              Request history from all hospitals
            </button>
          ) : undefined
        }
      >
        {awaitingResponses ? (
          <p className="mb-4 rounded-md border border-green-15 bg-mint px-3 py-2 text-sm text-green">
            Showing records from {status?.summary.shareCount} of {status?.summary.totalIncludingOwn} hospitals
          </p>
        ) : null}

        {prescriptions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                  <th scope="col" className="pb-3 pr-4">Diagnosis</th>
                  <th scope="col" className="px-4 pb-3">Doctor</th>
                  <th scope="col" className="px-4 pb-3">Source</th>
                  <th scope="col" className="px-4 pb-3">Medicines</th>
                  <th scope="col" className="px-4 pb-3">Prescribed</th>
                  <th scope="col" className="pb-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-green-15">
                {prescriptions.map((prescription, index) => (
                  <tr key={prescription.id}>
                    <td className="py-4 pr-4 font-semibold text-green">
                      {prescription.diagnosis || "—"}
                    </td>
                    <td className="px-4 py-4 text-sm text-green-70">
                      {prescription.doctorName || "—"}
                    </td>
                    <td className="px-4 py-4">
                      {prescription.isShared ? (
                        <span className="inline-flex items-center rounded-full border border-green-15 bg-mint px-2.5 py-0.5 text-xs font-semibold text-green">
                          From {hospitalLabel(prescription.issuingHospitalName, index)}
                        </span>
                      ) : (
                        <span className="text-xs text-green-70">This hospital</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-sm text-green-70">
                      {prescription.items.length}
                    </td>
                    <td className="px-4 py-4 text-xs text-green-70">
                      {formatDate(prescription.prescribedAt)}
                    </td>
                    <td className="py-4 pl-4 text-right">
                      <Link
                        href={
                          prescription.isShared
                            ? `/dashboard/prescriptions/${prescription.id}?shared=1`
                            : `/dashboard/prescriptions/${prescription.id}`
                        }
                        className="text-sm font-semibold text-green underline underline-offset-4"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-green-70">No prescriptions for this patient yet.</p>
        )}
      </Card>

      {dialogOpen && !isSharedPatient ? (
        <ShareHistoryDialog
          patientId={patientId}
          onClose={() => setDialogOpen(false)}
          onDone={() => broadcastShareChanged()}
        />
      ) : null}
    </div>
  );
}
