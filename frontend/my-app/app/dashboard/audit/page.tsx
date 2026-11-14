import type { Metadata } from "next";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import { demoAuditLogs, formatDateTime } from "@/lib/demo-data";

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

export default function AuditPage() {
  const logs = [...demoAuditLogs].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Read-only history of actions taken by this hospital workspace."
      />

      <Card className="mt-6">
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
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
