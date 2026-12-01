"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import {
  AdminApiError,
  approveHospital,
  getHospital,
  isUnauthorized,
  rejectHospital,
} from "@/lib/api";
import { formatDate, formatLocation } from "@/lib/format";
import type { Hospital } from "@/lib/types";

type PendingAction = "approving" | "rejecting" | null;

export function HospitalDetail() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const hospitalId = Number(params.id);
  const validId = Number.isInteger(hospitalId) && hospitalId > 0;

  const [hospital, setHospital] = useState<Hospital | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [action, setAction] = useState<PendingAction>(null);
  const [reason, setReason] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!validId) {
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        const data = await getHospital(hospitalId);
        if (cancelled) {
          return;
        }
        setHospital(data.hospital);
        setLoadError(null);
      } catch (err) {
        if (cancelled) {
          return;
        }
        if (isUnauthorized(err)) {
          router.replace("/login");
          return;
        }
        setLoadError(
          err instanceof AdminApiError ? err.message : "Failed to load hospital."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [validId, hospitalId, refreshKey, router]);

  function retry() {
    setLoading(true);
    setLoadError(null);
    setRefreshKey((key) => key + 1);
  }

  function handleActionError(err: unknown) {
    if (isUnauthorized(err)) {
      router.replace("/login");
      return;
    }
    setActionError(
      err instanceof AdminApiError ? err.message : "The action could not be completed."
    );
  }

  async function handleApprove() {
    if (!hospital) {
      return;
    }
    if (
      !window.confirm(
        `Approve "${hospital.name}"? Their hospital account will be able to sign in immediately.`
      )
    ) {
      return;
    }

    setAction("approving");
    setActionError(null);
    setNotice(null);

    try {
      const data = await approveHospital(hospital.id);
      setHospital(data.hospital);
      setNotice("Hospital approved.");
    } catch (err) {
      handleActionError(err);
    } finally {
      setAction(null);
    }
  }

  async function handleReject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hospital) {
      return;
    }

    const trimmed = reason.trim();
    if (!trimmed) {
      setActionError("Please provide a reason for rejection.");
      return;
    }

    if (!window.confirm(`Reject "${hospital.name}"?`)) {
      return;
    }

    setAction("rejecting");
    setActionError(null);
    setNotice(null);

    try {
      const data = await rejectHospital(hospital.id, trimmed);
      setHospital(data.hospital);
      setReason("");
      setNotice("Hospital rejected.");
    } catch (err) {
      handleActionError(err);
    } finally {
      setAction(null);
    }
  }

  if (!validId) {
    return (
      <div className="space-y-4">
        <Link
          href="/hospitals"
          className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          ← Back to hospitals
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          Invalid hospital id.
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-sm text-zinc-500">Loading hospital details…</div>
    );
  }

  if (loadError || !hospital) {
    return (
      <div className="space-y-4">
        <Link
          href="/hospitals"
          className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          ← Back to hospitals
        </Link>
        <div className="flex flex-col items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{loadError ?? "Hospital not found."}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-md border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const approving = action === "approving";
  const rejecting = action === "rejecting";
  const busy = action !== null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/hospitals"
          className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          ← Back to hospitals
        </Link>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {hospital.name}
          </h1>
          <StatusBadge status={hospital.status} />
        </div>
        <p className="mt-1 font-mono text-sm text-zinc-500">
          {hospital.license_number}
        </p>
      </div>

      {notice ? (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {actionError}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
              Hospital details
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <DetailItem label="Location" value={formatLocation(hospital)} />
              <DetailItem label="Owner" value={hospital.owner_name} />
              <DetailItem label="Registered" value={formatDate(hospital.created_at)} />
              <DetailItem label="Last updated" value={formatDate(hospital.updated_at)} />
              <DetailItem
                label="Reviewed by"
                value={
                  hospital.reviewed_by_name
                    ? `${hospital.reviewed_by_name}${
                        hospital.reviewed_by_email
                          ? ` (${hospital.reviewed_by_email})`
                          : ""
                      }`
                    : "—"
                }
              />
              <DetailItem label="Reviewed at" value={formatDate(hospital.reviewed_at)} />
            </dl>
          </section>

          {hospital.status === "rejected" ? (
            <section className="rounded-xl border border-rose-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-rose-600">
                Rejection reason
              </h2>
              <p className="mt-3 text-sm whitespace-pre-wrap text-zinc-700">
                {hospital.rejection_reason || "No reason recorded."}
              </p>
            </section>
          ) : null}
        </div>

        <aside className="space-y-6">
          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
              Review decision
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              Approving lets this hospital sign in. Rejecting blocks access and
              shows the reason to the hospital owner.
            </p>

            <button
              type="button"
              onClick={() => void handleApprove()}
              disabled={busy || hospital.status === "approved"}
              className="mt-4 w-full rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {approving ? "Approving…" : "Approve hospital"}
            </button>
            {hospital.status === "approved" ? (
              <p className="mt-2 text-xs text-zinc-500">
                This hospital is already approved.
              </p>
            ) : null}

            <form onSubmit={handleReject} className="mt-5 border-t border-zinc-100 pt-5">
              <label
                htmlFor="reason"
                className="block text-sm font-medium text-zinc-700"
              >
                Rejection reason
              </label>
              <textarea
                id="reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={4}
                maxLength={1000}
                placeholder="Explain what the hospital needs to fix before it can be approved."
                className="mt-1.5 w-full resize-y rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200"
              />
              <button
                type="submit"
                disabled={busy || hospital.status === "rejected"}
                className="mt-3 w-full rounded-md bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {rejecting ? "Rejecting…" : "Reject hospital"}
              </button>
              {hospital.status === "rejected" ? (
                <p className="mt-2 text-xs text-zinc-500">
                  This hospital is already rejected.
                </p>
              ) : null}
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-zinc-900">{value}</dd>
    </div>
  );
}
