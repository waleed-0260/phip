import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import ButtonLink from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import DetailList from "@/components/dashboard/DetailList";
import PageHeader from "@/components/dashboard/PageHeader";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { requirePermission } from "@/lib/auth/require";
import { formatDate, formatDateTime } from "@/lib/format";
import { can } from "@/lib/permissions";
import { getPatientDetail } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Patient details",
};

export default async function PatientPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const session = await requirePermission("patient:read");

  const { patientId } = await params;
  const detail = await getPatientDetail(patientId);

  if (!detail) {
    notFound();
  }

  const { patient, counts, records, prescriptions } = detail;
  const canWritePatient = can(session.role, "patient:write");
  const canReadRecords = can(session.role, "record:read");
  const canWriteRecords = can(session.role, "record:write");
  const canReadPrescriptions = can(session.role, "prescription:read");
  const canWritePrescriptions = can(session.role, "prescription:write");

  return (
    <div>
      <PageHeader
        title={patient.fullName}
        description={`${patient.phipId} · ${patient.localMrn || "No MRN"} · ${patient.city || "Location not recorded"}`}
        actions={
          canWritePatient || canWriteRecords || canWritePrescriptions ? (
          <>
            {canWritePatient ? (
              <ButtonLink href={`/dashboard/patients/${patient.id}/edit`} variant="outline">
                {patient.createdByThisHospital ? "Edit details" : "Manage link"}
              </ButtonLink>
            ) : null}
            {canWriteRecords ? (
              <ButtonLink href={`/dashboard/patients/${patient.id}/records/new`}>
                New record
              </ButtonLink>
            ) : null}
            {canWritePrescriptions ? (
              <ButtonLink
                href={`/dashboard/patients/${patient.id}/prescriptions/new`}
                variant="outline"
              >
                New prescription
              </ButtonLink>
            ) : null}
          </>
          ) : undefined
        }
      />

      <div className="mt-4">
        <Link
          href="/dashboard/patients"
          className="inline-flex items-center gap-2 text-sm font-semibold text-green underline underline-offset-4"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to patients
        </Link>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title="Patient details">
          <DetailList
            items={[
              { label: "PHIP ID", value: patient.phipId },
              { label: "National ID type", value: patient.nationalIdType || "—" },
              { label: "Date of birth", value: formatDate(patient.dateOfBirth) },
              { label: "Gender", value: patient.gender || "—" },
              { label: "Blood group", value: patient.bloodGroup || "—" },
              { label: "Phone", value: patient.phone || "—" },
              { label: "Father or guardian", value: patient.fatherOrGuardian || "—" },
              { label: "City", value: patient.city || "—" },
            ]}
          />
        </Card>

        <Card
          title="Hospital relationship"
          actions={
            canWritePatient ? (
              <Link
                href={`/dashboard/patients/${patient.id}/edit`}
                className="text-sm font-semibold text-green underline underline-offset-4"
              >
                Manage
              </Link>
            ) : undefined
          }
        >
          <DetailList
            items={[
              { label: "Local MRN", value: patient.localMrn },
              { label: "Relationship", value: <StatusBadge value={patient.relationType} /> },
              { label: "Status", value: <StatusBadge value={patient.status} /> },
              { label: "First visit", value: formatDateTime(patient.firstVisitAt) },
              { label: "Last visit", value: formatDateTime(patient.lastVisitAt) },
              {
                label: "Created by this hospital",
                value: patient.createdByThisHospital ? "Yes" : "No",
              },
            ]}
          />
        </Card>
      </div>

      {canReadRecords ? (
      <Card
        className="mt-6"
        title="Medical records"
        description={`${counts.records} record${counts.records === 1 ? "" : "s"} for this patient.`}
        actions={
          canWriteRecords ? (
            <Link
              href={`/dashboard/patients/${patient.id}/records/new`}
              className="text-sm font-semibold text-green underline underline-offset-4"
            >
              Add record
            </Link>
          ) : undefined
        }
      >
        {records.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                  <th scope="col" className="pb-3 pr-4">
                    Record
                  </th>
                  <th scope="col" className="px-4 pb-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 pb-3">
                    Date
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
                      <Link
                        href={`/dashboard/records/${record.id}`}
                        className="font-semibold capitalize text-green underline-offset-4 hover:underline"
                      >
                        {record.recordType.replace(/_/g, " ")}
                      </Link>
                      <p className="mt-1 line-clamp-2 text-sm text-green-70">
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
        ) : (
          <p className="text-sm text-green-70">No records for this patient yet.</p>
        )}
      </Card>
      ) : null}

      {canReadPrescriptions ? (
      <Card
        className="mt-6"
        title="Prescriptions"
        description={`${counts.prescriptions} prescription${counts.prescriptions === 1 ? "" : "s"} for this patient.`}
        actions={
          canWritePrescriptions ? (
            <Link
              href={`/dashboard/patients/${patient.id}/prescriptions/new`}
              className="text-sm font-semibold text-green underline underline-offset-4"
            >
              Add prescription
            </Link>
          ) : undefined
        }
      >
        {prescriptions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                  <th scope="col" className="pb-3 pr-4">
                    Diagnosis
                  </th>
                  <th scope="col" className="px-4 pb-3">
                    Doctor
                  </th>
                  <th scope="col" className="px-4 pb-3">
                    Medicines
                  </th>
                  <th scope="col" className="px-4 pb-3">
                    Prescribed
                  </th>
                  <th scope="col" className="pb-3 pl-4 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-green-15">
                {prescriptions.map((prescription) => (
                  <tr key={prescription.id}>
                    <td className="py-4 pr-4 font-semibold text-green">
                      {prescription.diagnosis}
                    </td>
                    <td className="px-4 py-4 text-sm text-green-70">
                      {prescription.doctorName}
                    </td>
                    <td className="px-4 py-4 text-sm text-green-70">
                      {prescription.items.length}
                    </td>
                    <td className="px-4 py-4 text-xs text-green-70">
                      {formatDate(prescription.prescribedAt)}
                    </td>
                    <td className="py-4 pl-4 text-right">
                      <Link
                        href={`/dashboard/prescriptions/${prescription.id}`}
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
        ) : (
          <p className="text-sm text-green-70">No prescriptions for this patient yet.</p>
        )}
      </Card>
      ) : null}
    </div>
  );
}
