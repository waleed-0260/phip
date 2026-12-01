import type { Metadata } from "next";
import Link from "next/link";
import ButtonLink, { buttonStyles } from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { inputClass } from "@/components/FormField";
import { requirePermission } from "@/lib/auth/require";
import { formatDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import {
  nonnegativeInt,
  pageHref,
  positiveInt,
  single,
  type SearchParams,
} from "@/lib/page-params";
import { getPatients } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Patients",
};

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requirePermission("patient:read");

  const params = await searchParams;
  const search = single(params.search);
  const status = single(params.status);
  const limit = positiveInt(single(params.limit), 50);
  const offset = nonnegativeInt(single(params.offset));

  const { patients, total } = await getPatients({ search, status, limit, offset });
  const hasPrevious = offset > 0;
  const hasNext = offset + patients.length < total;

  return (
    <div>
      <PageHeader
        title="Patients"
        description="Patients available to this hospital workspace, including patients shared by partner hospitals. Registering an existing national ID creates a link instead of a duplicate patient."
        actions={
          can(session.role, "patient:write") ? (
            <ButtonLink href="/dashboard/patients/new">Register patient</ButtonLink>
          ) : undefined
        }
      />

      <Card className="mt-6">
        <form method="get" className="flex flex-wrap items-end gap-4 pb-5">
          <div>
            <label
              htmlFor="patient-search"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-green-70"
            >
              Search
            </label>
            <input
              id="patient-search"
              name="search"
              type="search"
              defaultValue={search}
              placeholder="Name or PHIP ID"
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor="patient-status"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-green-70"
            >
              Status
            </label>
            <select
              id="patient-status"
              name="status"
              defaultValue={status}
              className={inputClass}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="discharged">Discharged</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>
          <button type="submit" className={buttonStyles("solid")}>
            Apply filters
          </button>
          {search || status ? (
            <Link
              href="/dashboard/patients"
              className="text-sm font-semibold text-green underline underline-offset-4"
            >
              Clear
            </Link>
          ) : null}
        </form>

        <p className="border-t border-green-15 py-3 text-xs text-green-70">
          {total} patient{total === 1 ? "" : "s"} available to this hospital.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead>
              <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                <th scope="col" className="pb-3 pr-4">
                  Patient
                </th>
                <th scope="col" className="px-4 pb-3">
                  PHIP ID
                </th>
                <th scope="col" className="px-4 pb-3">
                  Local MRN
                </th>
                <th scope="col" className="px-4 pb-3">
                  Source
                </th>
                <th scope="col" className="px-4 pb-3">
                  Relationship
                </th>
                <th scope="col" className="px-4 pb-3">
                  Status
                </th>
                <th scope="col" className="px-4 pb-3">
                  Last visit
                </th>
                <th scope="col" className="pb-3 pl-4 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-15">
              {patients.map((patient) => (
                <tr key={patient.id}>
                  <td className="py-4 pr-4">
                    <Link
                      href={`/dashboard/patients/${patient.id}`}
                      className="font-semibold text-green underline-offset-4 hover:underline"
                    >
                      {patient.fullName}
                    </Link>
                    <p className="mt-1 text-xs text-green-70">
                      Born {formatDate(patient.dateOfBirth)} · {patient.gender || "Not recorded"}
                    </p>
                  </td>
                  <td className="px-4 py-4 font-mono text-xs text-green-70">
                    {patient.phipId}
                  </td>
                  <td className="px-4 py-4 font-mono text-xs text-green-70">
                    {patient.localMrn || "—"}
                  </td>
                  <td className="px-4 py-4 text-xs text-green-70">
                    {patient.isShared ? (
                      <span className="rounded-full bg-green-10 px-2 py-1 font-semibold text-green">
                        Shared from {patient.sourceHospitalName || "partner hospital"}
                      </span>
                    ) : (
                      "This hospital"
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge value={patient.relationType} />
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge value={patient.status} />
                  </td>
                  <td className="px-4 py-4 text-xs text-green-70">
                    {formatDate(patient.lastVisitAt)}
                  </td>
                  <td className="py-4 pl-4 text-right">
                    <Link
                      href={`/dashboard/patients/${patient.id}`}
                      className="text-sm font-semibold text-green underline underline-offset-4"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
              {patients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-sm text-green-70">
                    No patients match these filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {hasPrevious || hasNext ? (
          <div className="flex items-center justify-between gap-4 border-t border-green-15 pt-4 text-sm">
            {hasPrevious ? (
              <Link
                href={pageHref("/dashboard/patients", params, {
                  offset: Math.max(0, offset - limit),
                })}
                className="font-semibold text-green underline underline-offset-4"
              >
                Previous
              </Link>
            ) : (
              <span />
            )}
            {hasNext ? (
              <Link
                href={pageHref("/dashboard/patients", params, {
                  offset: offset + limit,
                })}
                className="font-semibold text-green underline underline-offset-4"
              >
                Next
              </Link>
            ) : (
              <span />
            )}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
