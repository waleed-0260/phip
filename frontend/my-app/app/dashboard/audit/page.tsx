import type { Metadata } from "next";
import Link from "next/link";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import { requirePermission } from "@/lib/auth/require";
import { formatDateTime } from "@/lib/format";
import {
  nonnegativeInt,
  pageHref,
  positiveInt,
  single,
  type SearchParams,
} from "@/lib/page-params";
import { getAudit } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Audit log",
};

function formatDetails(details: Record<string, unknown>): string {
  return Object.entries(details)
    .map(([key, value]) => {
      const formatted =
        typeof value === "object" && value !== null
          ? JSON.stringify(value)
          : String(value);
      return `${key.replace(/_/g, " ")}: ${formatted}`;
    })
    .join(" · ");
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePermission("audit:read");

  const params = await searchParams;
  const limit = positiveInt(single(params.limit), 50);
  const offset = nonnegativeInt(single(params.offset));
  const { logs, pagination } = await getAudit({ limit, offset });
  const hasPrevious = offset > 0;
  const hasNext = offset + logs.length < pagination.total;

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Read-only history of actions taken by this hospital workspace."
      />

      <Card className="mt-6">
        <p className="border-b border-green-15 py-3 text-xs text-green-70">
          {pagination.total} event{pagination.total === 1 ? "" : "s"} recorded.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                <th scope="col" className="pb-3 pr-4">
                  Action
                </th>
                <th scope="col" className="px-4 pb-3">
                  Entity
                </th>
                <th scope="col" className="px-4 pb-3">
                  Details
                </th>
                <th scope="col" className="pb-3 pl-4">
                  Time
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-15">
              {logs.map((entry) => (
                <tr key={entry.id}>
                  <td className="py-4 pr-4">
                    <span className="font-mono text-xs font-semibold text-green">
                      {entry.action}
                    </span>
                  </td>
                  <td className="px-4 py-4 capitalize text-sm text-green-70">
                    {entry.entityType}
                    {entry.entityId ? ` #${entry.entityId}` : ""}
                  </td>
                  <td className="max-w-lg px-4 py-4 text-sm leading-6 text-green-70">
                    {formatDetails(entry.details)}
                  </td>
                  <td className="py-4 pl-4 text-xs text-green-70">
                    {formatDateTime(entry.createdAt)}
                  </td>
                </tr>
              ))}
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-sm text-green-70">
                    No audit events yet.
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
                href={pageHref("/dashboard/audit", params, {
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
                href={pageHref("/dashboard/audit", params, {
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
