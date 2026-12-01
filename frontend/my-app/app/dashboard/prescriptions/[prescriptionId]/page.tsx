import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import ButtonLink from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import DeletePrescriptionButton from "@/components/forms/DeletePrescriptionButton";
import DetailList from "@/components/dashboard/DetailList";
import PageHeader from "@/components/dashboard/PageHeader";
import { requirePermission } from "@/lib/auth/require";
import { formatDateTime } from "@/lib/format";
import { can } from "@/lib/permissions";
import { getPrescription, getRecord, getSharedPrescription } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Prescription details",
};

export default async function PrescriptionPage({
  params,
  searchParams,
}: {
  params: Promise<{ prescriptionId: string }>;
  searchParams: Promise<{ shared?: string | string[] | undefined }>;
}) {
  const session = await requirePermission("prescription:read");

  const { prescriptionId } = await params;
  const query = await searchParams;
  const sharedView = query.shared === "1";
  let prescription = sharedView
    ? await getSharedPrescription(prescriptionId)
    : await getPrescription(prescriptionId);
  if (!prescription && !sharedView) {
    prescription = await getSharedPrescription(prescriptionId);
  }

  if (!prescription) {
    notFound();
  }

  const readOnly = sharedView || prescription.isShared;
  const linkedRecord =
    !readOnly && prescription.recordId
      ? await getRecord(String(prescription.recordId))
      : null;
  const canWritePrescription =
    !readOnly && can(session.role, "prescription:write");

  return (
    <div>
      <PageHeader
        title="Prescription"
        description={`${prescription.patientName} · ${prescription.phipId}${readOnly ? " · Read-only shared prescription" : ""}`}
        actions={
          <>
            <ButtonLink
              href={`/dashboard/patients/${prescription.patientId}`}
              variant="outline"
            >
              View patient
            </ButtonLink>
            {canWritePrescription ? (
              <ButtonLink
                href={`/dashboard/patients/${prescription.patientId}/prescriptions/new`}
              >
                New prescription
              </ButtonLink>
            ) : null}
          </>
        }
      />

      <div className="mt-4">
        <Link
          href={
            readOnly
              ? `/dashboard/patients/${prescription.patientId}`
              : "/dashboard/prescriptions"
          }
          className="inline-flex items-center gap-2 text-sm font-semibold text-green underline underline-offset-4"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          {readOnly ? "Back to patient" : "Back to prescriptions"}
        </Link>
      </div>

      {readOnly ? (
        <p className="mt-4 rounded-md border border-green-15 bg-mint px-3 py-2 text-sm text-green">
          This prescription was shared by {prescription.issuingHospitalName ?? "another hospital"}.
          You can read it but cannot edit or delete it.
        </p>
      ) : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card title="Prescription details">
            <DetailList
              items={[
                {
                  label: "Patient",
                  value: (
                    <Link
                      href={`/dashboard/patients/${prescription.patientId}`}
                      className="underline underline-offset-4"
                    >
                      {prescription.patientName}
                    </Link>
                  ),
                },
                { label: "PHIP ID", value: prescription.phipId },
                { label: "Doctor", value: prescription.doctorName },
                { label: "Diagnosis", value: prescription.diagnosis },
                { label: "Prescribed", value: formatDateTime(prescription.prescribedAt) },
                readOnly
                  ? {
                      label: "Source",
                      value:
                        prescription.issuingHospitalName ?? "Another hospital",
                    }
                  : {
                      label: "Linked record",
                      value: linkedRecord ? (
                        <Link
                          href={`/dashboard/records/${linkedRecord.id}`}
                          className="capitalize underline underline-offset-4"
                        >
                          {linkedRecord.recordType.replace(/_/g, " ")}
                        </Link>
                      ) : (
                        "Not linked"
                      ),
                    },
              ]}
            />
            {prescription.notes ? (
              <p className="mt-5 border-t border-green-15 pt-4 text-sm leading-6 text-green">
                {prescription.notes}
              </p>
            ) : null}
          </Card>

          <Card
            title="Medicines"
            description={`${prescription.items.length} item${prescription.items.length === 1 ? "" : "s"} on this prescription.`}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                    <th scope="col" className="pb-3 pr-4">
                      Medicine
                    </th>
                    <th scope="col" className="px-4 pb-3">
                      Dosage
                    </th>
                    <th scope="col" className="px-4 pb-3">
                      Frequency
                    </th>
                    <th scope="col" className="px-4 pb-3">
                      Duration
                    </th>
                    <th scope="col" className="pb-3 pl-4">
                      Instructions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-green-15">
                  {prescription.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-4 pr-4 font-semibold text-green">
                        {item.medicineName}
                      </td>
                      <td className="px-4 py-4 text-sm text-green-70">{item.dosage}</td>
                      <td className="px-4 py-4 text-sm text-green-70">
                        {item.frequency}
                      </td>
                      <td className="px-4 py-4 text-sm text-green-70">
                        {item.durationDays ? `${item.durationDays} days` : "—"}
                      </td>
                      <td className="py-4 pl-4 text-sm text-green-70">
                        {item.instructions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {canWritePrescription ? (
          <Card
            title="Prescription actions"
            description="Prescriptions are soft-deleted so the audit history remains intact."
          >
            <DeletePrescriptionButton prescriptionId={prescription.id} />
          </Card>
        ) : null}
      </div>
    </div>
  );
}
