import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ButtonLink from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import DetailList from "@/components/dashboard/DetailList";
import PageHeader from "@/components/dashboard/PageHeader";
import StatCard from "@/components/dashboard/StatCard";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { requirePermission } from "@/lib/auth/require";
import { formatDate, formatDateTime } from "@/lib/format";
import { getDashboard } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  await requirePermission("dashboard:view");

  const { stats, hospitalName, licenseNumber, ownerName, location, recentRecords, recentActivity } =
    await getDashboard();

  return (
    <div>
      <PageHeader
        title="Hospital dashboard"
        description="A preview of the records, patients, and activity managed by this hospital workspace."
        actions={
          <>
            <ButtonLink href="/dashboard/patients/new">Register patient</ButtonLink>
            <ButtonLink href="/dashboard/records/new" variant="outline">
              New record
            </ButtonLink>
          </>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Linked patients"
          value={stats.total_patients}
          hint="Patients linked to this hospital"
        />
        <StatCard label="Registered here" value={stats.registered_patients} />
        <StatCard label="Eligible national patients" value={stats.national_patients} />
        <StatCard label="Eligible patients registered elsewhere" value={stats.other_hospital_patients} />
        <StatCard
          label="Medical records"
          value={stats.total_records}
          hint={`${stats.active_records} active · ${stats.archived_records} archived`}
        />
        <StatCard
          label="Prescriptions"
          value={stats.total_prescriptions}
          hint="Prescriptions in this workspace"
        />
        <StatCard
          label="Recent activity"
          value={recentActivity.length}
          hint="Latest audit events"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card
          title="Recent records"
          description="Most recently created patient records."
          actions={
            <Link
              href="/dashboard/records"
              className="inline-flex items-center gap-1 text-sm font-semibold text-green underline underline-offset-4"
            >
              View all
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          }
        >
          <ul className="divide-y divide-green-15">
            {recentRecords.map((record) => (
              <li key={record.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/dashboard/records/${record.id}`}
                        className="font-semibold capitalize text-green underline-offset-4 hover:underline"
                      >
                        {record.recordType.replace(/_/g, " ")}
                      </Link>
                      <StatusBadge value={record.status} />
                    </div>
                    <p className="mt-1 text-sm text-green-70">{record.patientName}</p>
                    <p className="mt-1 line-clamp-2 text-sm leading-6 text-green-70">
                      {record.description}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs font-medium text-green-70">
                    {formatDate(record.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card
            title="Hospital profile"
            actions={
              <Link
                href="/dashboard/profile"
                className="text-sm font-semibold text-green underline underline-offset-4"
              >
                Edit
              </Link>
            }
          >
            <DetailList
              items={[
                { label: "Hospital", value: hospitalName },
                  {
                    label: "License",
                    value: (
                      <span className="font-mono text-xs">{licenseNumber}</span>
                    ),
                  },
                  { label: "Owner", value: ownerName },
                  {
                    label: "Location",
                    value: location,
                  },
              ]}
            />
          </Card>

          <Card
            title="Recent activity"
            actions={
              <Link
                href="/dashboard/audit"
                className="text-sm font-semibold text-green underline underline-offset-4"
              >
                Audit log
              </Link>
            }
          >
            <ul className="space-y-3">
              {recentActivity.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-green">
                      {entry.action}
                    </p>
                    <p className="mt-1 truncate text-xs text-green-70">
                      {typeof entry.details.patientName === "string"
                        ? entry.details.patientName
                        : entry.entityType}
                    </p>
                  </div>
                  <time
                    dateTime={entry.createdAt}
                    className="shrink-0 text-right text-[11px] text-green-70"
                  >
                    {formatDateTime(entry.createdAt)}
                  </time>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
