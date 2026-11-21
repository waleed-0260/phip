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
import { getRecords } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Records",
};

export default async function RecordsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requirePermission("record:read");

  const params = await searchParams;
  const status = single(params.status);
  const limit = positiveInt(single(params.limit), 50);
  const offset = nonnegativeInt(single(params.offset));
  const { records, pagination } = await getRecords({ status, limit, offset });
  const hasPrevious = offset > 0;
  const hasNext = offset + records.length < pagination.total;

  return (
    <div>
      <PageHeader
        title="Medical records"
        description="Hospital records including patient-linked clinical entries and walk-in records."
        actions={
          can(session.role, "record:write") ? (
            <ButtonLink href="/dashboard/records/new">New record</ButtonLink>
          ) : undefined
        }
      />

      <Card className="mt-6">
        <form method="get" className="flex flex-wrap items-end gap-4 pb-5">
          <div>
            <label
              htmlFor="record-status"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-green-70"
            >
              Status
            </label>
            <select
              id="record-status"
              name="status"
              defaultValue={status}
              className={inputClass}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <button type="submit" className={buttonStyles("solid")}>
            Apply filters
          </button>
        </form>

        <p className="border-t border-green-15 py-3 text-xs text-green-70">
          {pagination.total} record{pagination.total === 1 ? "" : "s"} in this workspace.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                <th scope="col" className="pb-3 pr-4">
                  Patient
                </th>
                <th scope="col" className="px-4 pb-3">
                  Record type
                </th>
                <th scope="col" className="px-4 pb-3">
                  Summary
                </th>
                <th scope="col" className="px-4 pb-3">
                  Status
                </th>
                <th scope="col" className="px-4 pb-3">
                  Created
                </th>
                <th scope="col" className="pb-3 pl-4 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-15">
              {records.map((record) => (
                <tr key={record.id}>
                  <td className="py-4 pr-4">
                    {record.patientId ? (
                      <Link
                        href={`/dashboard/patients/${record.patientId}`}
                        className="font-semibold text-green underline-offset-4 hover:underline"
                      >
                        {record.patientName}
                      </Link>
                    ) : (
                      <span className="font-semibold text-green">
                        {record.patientName}
                      </span>
                    )}
                    <p className="mt-1 font-mono text-xs text-green-70">
                      {record.patientIdentifier || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-4 capitalize text-green-70">
                    {record.recordType.replace(/_/g, " ")}
                  </td>
                  <td className="max-w-md px-4 py-4">
                    <p className="line-clamp-2 text-sm leading-6 text-green-70">
                      {record.description || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge value={record.status} />
                  </td>
                  <td className="px-4 py-4 text-xs text-green-70">
                    {formatDate(record.createdAt)}
                  </td>
                  <td className="py-4 pl-4 text-right">
                    <Link
                      href={`/dashboard/records/${record.id}`}
                      className="text-sm font-semibold text-green underline underline-offset-4"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
              {records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-sm text-green-70">
                    No records match this filter.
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
                href={pageHref("/dashboard/records", params, {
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
                href={pageHref("/dashboard/records", params, {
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
