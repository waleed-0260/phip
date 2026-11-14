import type { Metadata } from "next";
import Link from "next/link";
import ButtonLink from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { formatDate, getRecentRecords } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Records",
};

export default function RecordsPage() {
  const records = getRecentRecords(50);

  return (
    <div>
      <PageHeader
        title="Medical records"
        description="Hospital records including patient-linked clinical entries and walk-in records."
        actions={<ButtonLink href="/dashboard/records/new">New record</ButtonLink>}
      />

      <Card className="mt-6">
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
                      <span className="font-semibold text-green">{record.patientName}</span>
                    )}
                    <p className="mt-1 font-mono text-xs text-green-70">
                      {record.patientIdentifier}
                    </p>
                  </td>
                  <td className="px-4 py-4 capitalize text-green-70">
                    {record.recordType.replace(/_/g, " ")}
                  </td>
                  <td className="max-w-md px-4 py-4">
                    <p className="line-clamp-2 text-sm leading-6 text-green-70">
                      {record.description}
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
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
