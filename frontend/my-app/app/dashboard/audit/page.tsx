import type { Metadata } from "next";
import Link from "next/link";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import { requirePermission } from "@/lib/auth/require";
import { can } from "@/lib/permissions";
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
  title: "Activity",
};

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requirePermission("dashboard:view");
  const hospitalWide = can(session.role, "audit:read");

  const params = await searchParams;
  const limit = Math.min(100, positiveInt(single(params.limit), 50));
  const offset = nonnegativeInt(single(params.offset));
  const { logs, pagination } = await getAudit({ limit, offset });
  const hasPrevious = offset > 0;
  const hasNext = offset + logs.length < pagination.total;

  return (
    <div>
      <PageHeader
        title={hospitalWide ? "Hospital activity" : "My activity"}
        description={hospitalWide ? "Recent actions in your hospital workspace." : "Recent actions from your account."}
      />

      <Card className="mt-6">
        <p className="border-b border-green-15 py-3 text-xs text-green-70">
          {pagination.total} event{pagination.total === 1 ? "" : "s"} recorded.
        </p>
        {logs.length ? (
          <ol className="divide-y divide-green-15">
            {logs.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-start justify-between gap-2 py-4 text-sm">
                <div>
                  <p className="font-semibold text-green">{entry.summary ?? "An earlier activity was recorded."}</p>
                  {hospitalWide ? (
                    <p className="mt-1 text-green-70">{entry.actorName ?? "Actor unavailable"}</p>
                  ) : null}
                </div>
                <time className="text-green-70" dateTime={entry.createdAt}>
                  {formatDateTime(entry.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        ) : <p className="py-6 text-sm text-green-70">No activity recorded yet.</p>}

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
