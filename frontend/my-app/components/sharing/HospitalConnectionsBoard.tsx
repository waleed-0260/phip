"use client";

import { useCallback, useEffect, useState } from "react";
import Card from "@/components/dashboard/Card";
import { buttonStyles } from "@/components/ButtonLink";
import { ApiError, getHospitalConnections, changeHospitalConnection, type HospitalConnection } from "@/lib/api";
import { broadcastShareChanged } from "@/lib/sharing";
import { formatDateTime } from "@/lib/format";

const STATUSES = ["", "pending", "approved", "rejected", "revoked"] as const;

export default function HospitalConnectionsBoard({ hospitalId }: { hospitalId: number }) {
  const [tab, setTab] = useState<"incoming" | "outgoing" | "all">("incoming");
  const [status, setStatus] = useState("");
  const [requests, setRequests] = useState<HospitalConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [working, setWorking] = useState<number | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getHospitalConnections(tab, status || undefined);
      setRequests(data.requests);
    } catch (e) {
      setRequests([]);
      setError(e instanceof ApiError ? e.message : "Could not load hospital connections.");
    } finally {
      setLoading(false);
    }
  }, [tab, status]);

  useEffect(() => { void reload(); }, [reload]);

  async function act(row: HospitalConnection, action: "approve" | "reject" | "revoke" | "request") {
    if (action === "revoke" && !window.confirm("Revoke this connection for both hospitals immediately?")) return;
    setWorking(row.id);
    setError("");
    try {
      await changeHospitalConnection(row.id, action);
      broadcastShareChanged();
      await reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Unable to update the connection.");
    } finally {
      setWorking(null);
    }
  }

  return (
    <Card title="Hospital interoperability"
      description="Hospitals share the central patient workspace only after an administrator accepts the invitation. Connections are bilateral, permanent until revoked, and do not share with third-party hospitals.">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Connection list">
          {(["incoming", "outgoing", "all"] as const).map((value) => (
            <button key={value} type="button" onClick={() => setTab(value)}
              aria-pressed={tab === value}
              className={buttonStyles(tab === value ? "solid" : "outline", "px-3 py-2")}>
              {value === "all" ? "All connections" : value === "incoming" ? "Incoming invitations" : "Sent invitations"}
            </button>
          ))}
        </div>
        <label className="text-sm">
          <span className="mr-2">Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}
            className="rounded-md border border-green-15 px-2 py-2">
            {STATUSES.map((item) => <option key={item} value={item}>{item || "All"}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="mb-3 text-sm text-red-700" role="alert">{error}</p>}
      {loading ? <p className="py-5 text-sm">Loading hospital connections...</p> :
        requests.length === 0 ? <p className="py-5 text-sm">No hospital connection requests.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead><tr className="border-b">
              <th className="py-2">Hospital</th><th>Status</th><th>Requested</th><th>Action</th>
            </tr></thead>
            <tbody>{requests.map((row) => (
              <tr key={row.id} className="border-b">
                <td className="py-3 pr-4 font-medium">{row.other_hospital_name}</td>
                <td className="pr-4">{row.status}</td>
                <td className="pr-4">{formatDateTime(row.requested_at)}</td>
                <td className="py-3">
                  <div className="flex flex-wrap gap-2">
                    {row.status === "pending" && row.receiving_hospital_id === hospitalId && (
                      <>
                        <button disabled={working !== null}
                          className={buttonStyles("solid", "px-2 py-1")} onClick={() => void act(row, "approve")}>Approve</button>
                        <button disabled={working !== null} className={buttonStyles("outline", "px-2 py-1")}
                          onClick={() => void act(row, "reject")}>Reject</button>
                      </>
                    )}
                    {row.status === "approved" && (
                      <button disabled={working !== null} className={buttonStyles("outline", "px-2 py-1")}
                        onClick={() => void act(row, "revoke")}>Revoke access</button>
                    )}
                    {["rejected", "revoked"].includes(row.status) && row.requesting_hospital_id === hospitalId && (
                      <button disabled={working !== null} className={buttonStyles("outline", "px-2 py-1")}
                        onClick={() => void act(row, "request")}>Request again</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
