import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import ButtonLink from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import DemoButton from "@/components/dashboard/DemoButton";
import DemoForm from "@/components/dashboard/DemoForm";
import DetailList from "@/components/dashboard/DetailList";
import PageHeader from "@/components/dashboard/PageHeader";
import StatusBadge from "@/components/dashboard/StatusBadge";
import FormField, { inputClass } from "@/components/FormField";
import { requirePermission } from "@/lib/auth/require";
import { formatDateTime } from "@/lib/format";
import { can } from "@/lib/permissions";
import { getRecord, getRecordDetails } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Record details",
};

function formatDetailValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "—";
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

export default async function RecordPage({
  params,
}: {
  params: Promise<{ recordId: string }>;
}) {
  const session = await requirePermission("record:read");

  const { recordId } = await params;
  const record = await getRecord(recordId);

  if (!record) {
    notFound();
  }

  const linkedDetails = record.patientId
    ? await getRecordDetails(record.patientId, recordId)
    : null;
  const details = Object.entries(linkedDetails?.details ?? record.details);
  const canWriteRecord = can(session.role, "record:write");

  return (
    <div>
      <PageHeader
        title={`${record.recordType.replace(/_/g, " ")} record`}
        description={`${record.patientName} · ${record.patientIdentifier}`}
        actions={
          record.patientId ? (
            <ButtonLink
              href={`/dashboard/patients/${record.patientId}`}
              variant="outline"
            >
              View patient
            </ButtonLink>
          ) : undefined
        }
      />

      <div className="mt-4">
        <Link
          href="/dashboard/records"
          className="inline-flex items-center gap-2 text-sm font-semibold text-green underline underline-offset-4"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to records
        </Link>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card title="Record summary">
            <DetailList
              items={[
                {
                  label: "Patient",
                  value: record.patientId ? (
                    <Link
                      href={`/dashboard/patients/${record.patientId}`}
                      className="underline underline-offset-4"
                    >
                      {record.patientName}
                    </Link>
                  ) : (
                    record.patientName
                  ),
                },
                { label: "Identifier", value: record.patientIdentifier },
                {
                  label: "Record type",
                  value: (
                    <span className="capitalize">
                      {record.recordType.replace(/_/g, " ")}
                    </span>
                  ),
                },
                { label: "Status", value: <StatusBadge value={record.status} /> },
                { label: "Created", value: formatDateTime(record.createdAt) },
                { label: "Last updated", value: formatDateTime(record.updatedAt) },
              ]}
            />
            <p className="mt-5 border-t border-green-15 pt-4 text-sm leading-6 text-green">
              {record.description}
            </p>
          </Card>

          <Card title="Clinical details">
            {details.length > 0 ? (
              <dl className="grid gap-4 sm:grid-cols-2">
                {details.map(([key, value]) => (
                  <div key={key} className="min-w-0">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-green-70">
                      {key.replace(/_/g, " ")}
                    </dt>
                    <dd className="mt-1 break-words font-mono text-xs leading-5 text-green">
                      {formatDetailValue(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-green-70">
                No additional structured details were recorded.
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {canWriteRecord ? (
          <>
          <Card title="Update record" description="Change the record status.">
            <DemoForm
              submitLabel="Update record"
              cancelHref={`/dashboard/records/${record.id}`}
            >
              <FormField id="status" label="Status">
                <select
                  id="status"
                  name="status"
                  className={inputClass}
                  defaultValue={record.status}
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="archived">Archived</option>
                </select>
              </FormField>
            </DemoForm>
          </Card>

          <Card
            title="Record actions"
            description="Deleting a hospital record is permanent."
          >
            <DemoButton
              label="Delete record"
              variant="outline"
              message="Preview only — no record was deleted."
            />
          </Card>
          </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
