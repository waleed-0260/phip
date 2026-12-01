"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buttonStyles } from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { inputClass } from "@/components/FormField";
import {
  ApiError,
  cancelShareRequest,
  getIncomingShareRequests,
  getOutgoingShareRequests,
  revokeShareRequest,
  type ShareRequestRow,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { broadcastShareChanged, hospitalLabel, subscribeToShareChanges } from "@/lib/sharing";
import ShareActionDialog from "./ShareActionDialog";

const FILTERS = ["", "pending", "approved", "rejected", "revoked", "cancelled"];

export default function ShareRequestsBoard({ canManage }: { canManage: boolean }) {
  const [tab, setTab] = useState<"incoming" | "outgoing">(
    canManage ? "incoming" : "outgoing"
  );
  const [filter, setFilter] = useState("");
  const [requests, setRequests] = useState<ShareRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<{
    request: ShareRequestRow;
    action: "approve" | "reject";
  } | null>(null);
  const loadSeq = useRef(0);
  const loadInFlight = useRef(false);
  const loadQueued = useRef(false);
  const loadRef = useRef<(options?: { showLoading?: boolean }) => Promise<void>>(
    async () => {},
  );

  const load = useCallback(
    async (options?: { showLoading?: boolean }) => {
      if (loadInFlight.current) {
        loadQueued.current = true;
        return;
      }
      loadInFlight.current = true;
      const seq = ++loadSeq.current;
      if (options?.showLoading) {
        setLoading(true);
      }
      setError("");

      try {
        const data =
          tab === "incoming"
            ? await getIncomingShareRequests(filter)
            : await getOutgoingShareRequests(filter);
        if (seq !== loadSeq.current) {
          return;
        }
        setRequests(data.requests);
      } catch (err) {
        if (seq !== loadSeq.current) {
          return;
        }
        setRequests([]);
        setError(
          err instanceof ApiError ? err.message : "Unable to load share requests."
        );
      } finally {
        if (seq === loadSeq.current) {
          setLoading(false);
        }
        loadInFlight.current = false;
        if (loadQueued.current) {
          loadQueued.current = false;
          void loadRef.current({ showLoading: true });
        }
      }
    },
    [tab, filter]
  );

  useEffect(() => {
    loadRef.current = load;
    const initial = window.setTimeout(() => void load({ showLoading: true }), 0);
    const unsubscribe = subscribeToShareChanges(() => void load({ showLoading: true }));
    return () => {
      window.clearTimeout(initial);
      unsubscribe();
    };
  }, [load]);

  async function act(id: number, action: "revoke" | "cancel") {
    setBusyId(id);
    setError("");
    try {
      if (action === "revoke") {
        await revokeShareRequest(id);
      } else {
        await cancelShareRequest(id);
      }
      broadcastShareChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to update request.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card
      title="Share requests"
      description="Approved access expires automatically and can be revoked at any time."
      actions={
        <label className="flex items-center gap-2 text-sm text-green-70">
          <span className="sr-only">Filter by status</span>
          <select
            className={inputClass}
            value={filter}
            onChange={(event) => {
              if (event.target.value === filter) {
                return;
              }
              loadSeq.current += 1;
              setFilter(event.target.value);
              setRequests([]);
              setLoading(true);
            }}
          >
            <option value="">All statuses</option>
            {FILTERS.filter(Boolean).map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
      }
    >
      <div className="mb-4 flex gap-2 border-b border-green-15">
        {canManage ? (
          <button
            type="button"
            onClick={() => {
              if (tab === "incoming") {
                return;
              }
              loadSeq.current += 1;
              setTab("incoming");
              setRequests([]);
              setLoading(true);
            }}
            className={`px-3 py-2 text-sm font-semibold ${
              tab === "incoming"
                ? "border-b-2 border-green text-green"
                : "text-green-70"
            }`}
          >
            Incoming
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            if (tab === "outgoing") {
              return;
            }
            loadSeq.current += 1;
            setTab("outgoing");
            setRequests([]);
            setLoading(true);
          }}
          className={`px-3 py-2 text-sm font-semibold ${
            tab === "outgoing"
              ? "border-b-2 border-green text-green"
              : "text-green-70"
          }`}
        >
          Outgoing
        </button>
      </div>

      {error ? (
        <p role="alert" className="mb-3 text-sm font-semibold text-green">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="py-6 text-center text-sm text-green-70">
          Loading share requests…
        </p>
      ) : requests.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                <th scope="col" className="pb-3 pr-4">Patient</th>
                <th scope="col" className="px-4 pb-3">
                  Requested by
                </th>
                <th scope="col" className="px-4 pb-3">Requested</th>
                <th scope="col" className="px-4 pb-3">Status</th>
                <th scope="col" className="pb-3 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-15">
              {requests.map((request, index) => (
                <tr key={request.id}>
                  <td className="py-4 pr-4">
                    <p className="font-semibold text-green">{request.phip_id}</p>
                    <p className="mt-1 text-xs text-green-70">
                      {request.patient_full_name ?? "Patient"}
                    </p>
                  </td>
                  <td className="px-4 py-4 text-sm text-green-70">
                    {hospitalLabel(request.requesting_hospital_name, index)}
                  </td>
                  <td className="px-4 py-4 text-xs text-green-70">
                    {formatDateTime(request.requested_at)}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge value={request.status} />
                    {request.expires_at && request.status === "approved" ? (
                      <p className="mt-1 text-xs text-green-70">
                        Until {formatDateTime(request.expires_at)}
                      </p>
                    ) : null}
                  </td>
                  <td className="py-4 pl-4 text-right">
                    {tab === "incoming" && request.status === "pending" ? (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          className={buttonStyles("solid", "px-3 py-2")}
                          onClick={() => setDialog({ request, action: "approve" })}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className={buttonStyles("outline", "px-3 py-2")}
                          onClick={() => setDialog({ request, action: "reject" })}
                        >
                          Reject
                        </button>
                      </div>
                    ) : null}
                    {tab === "incoming" && request.status === "approved" ? (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        className={buttonStyles("outline", "px-3 py-2 disabled:opacity-60")}
                        onClick={() => void act(request.id, "revoke")}
                      >
                        Revoke
                      </button>
                    ) : null}
                    {tab === "outgoing" && request.status === "pending" ? (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        className={buttonStyles("outline", "px-3 py-2 disabled:opacity-60")}
                        onClick={() => void act(request.id, "cancel")}
                      >
                        Cancel
                      </button>
                    ) : null}
                    {((tab === "incoming" &&
                      !["pending", "approved"].includes(request.status)) ||
                      (tab === "outgoing" && request.status !== "pending")) && (
                      <span className="text-xs text-green-70">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-green-70">No share requests to show.</p>
      )}

      {dialog ? (
        <ShareActionDialog
          request={dialog.request}
          action={dialog.action}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            broadcastShareChanged();
          }}
        />
      ) : null}
    </Card>
  );
}
