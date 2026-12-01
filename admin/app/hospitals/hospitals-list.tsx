"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { AdminApiError, isUnauthorized, listHospitals } from "@/lib/api";
import { formatDate, formatLocation } from "@/lib/format";
import type { Hospital, HospitalStatus, Pagination } from "@/lib/types";

const PAGE_SIZE = 20;

type StatusFilter = "all" | HospitalStatus;

interface AppliedFilters {
  status: StatusFilter;
  search: string;
}

const EMPTY_FILTERS: AppliedFilters = { status: "all", search: "" };

export default function HospitalsList() {
  const router = useRouter();
  const [statusInput, setStatusInput] = useState<StatusFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<AppliedFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await listHospitals({
          status: filters.status === "all" ? undefined : filters.status,
          search: filters.search || undefined,
          page,
          limit: PAGE_SIZE,
        });
        if (cancelled) {
          return;
        }
        setHospitals(data.hospitals);
        setPagination(data.pagination);
        setError(null);
      } catch (err) {
        if (cancelled) {
          return;
        }
        if (isUnauthorized(err)) {
          router.replace("/login");
          return;
        }
        setError(
          err instanceof AdminApiError ? err.message : "Failed to load hospitals."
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
  }, [filters, page, refreshKey, router]);

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setPage(1);
    setFilters({ status: statusInput, search: searchInput.trim() });
    setRefreshKey((key) => key + 1);
  }

  function resetFilters() {
    setStatusInput("all");
    setSearchInput("");
    setLoading(true);
    setError(null);
    setPage(1);
    setFilters({ status: "all", search: "" });
    setRefreshKey((key) => key + 1);
  }

  function changePage(nextPage: number) {
    setLoading(true);
    setPage(nextPage);
  }

  const totalPages = pagination?.totalPages ?? 0;
  const total = pagination?.total ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Hospital registrations
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Approve or reject hospitals before they can sign in to PHIP.
        </p>
      </div>

      <form
        onSubmit={applyFilters}
        className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end"
      >
        <div className="sm:w-48">
          <label
            htmlFor="status"
            className="block text-xs font-medium uppercase tracking-wide text-zinc-500"
          >
            Status
          </label>
          <select
            id="status"
            value={statusInput}
            onChange={(event) => setStatusInput(event.target.value as StatusFilter)}
            className="mt-1.5 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="flex-1">
          <label
            htmlFor="search"
            className="block text-xs font-medium uppercase tracking-wide text-zinc-500"
          >
            Search
          </label>
          <input
            id="search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Name, license number, city or owner"
            className="mt-1.5 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200"
          />
        </div>

        <div className="flex items-center gap-2 sm:pb-0.5">
          <button
            type="submit"
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
          >
            Search
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            Reset
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        {error ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-3 border-b border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError(null);
                setRefreshKey((key) => key + 1);
              }}
              className="rounded-md border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="px-4 py-16 text-center text-sm text-zinc-500">
            Loading hospitals…
          </div>
        ) : hospitals.length === 0 ? (
          <div className="px-4 py-16 text-center text-sm text-zinc-500">
            No hospitals match these filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-sm">
              <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Hospital
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Location
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Owner
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Registered
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {hospitals.map((hospital) => (
                  <tr key={hospital.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/hospitals/${hospital.id}`}
                        className="font-medium text-zinc-900 hover:underline"
                      >
                        {hospital.name}
                      </Link>
                      <div className="mt-0.5 font-mono text-xs text-zinc-500">
                        {hospital.license_number}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {formatLocation(hospital)}
                    </td>
                    <td className="px-4 py-3 text-zinc-600">{hospital.owner_name}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={hospital.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-zinc-600">
                      {formatDate(hospital.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/hospitals/${hospital.id}`}
                        className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-600 sm:flex-row">
          <span>
            {total} hospital{total === 1 ? "" : "s"}
            {totalPages > 0 ? ` · page ${page} of ${totalPages}` : ""}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changePage(Math.max(1, page - 1))}
              disabled={loading || page <= 1}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => changePage(Math.min(totalPages, page + 1))}
              disabled={loading || totalPages === 0 || page >= totalPages}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
