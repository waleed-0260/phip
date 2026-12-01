import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import PrescriptionForm from "@/components/forms/PrescriptionForm";
import { requirePermission } from "@/lib/auth/require";
import { getPatient, getPatientRecords } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "New prescription",
};

export default async function NewPrescriptionPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  await requirePermission("prescription:write");

  const { patientId } = await params;
  const detail = await getPatient(patientId);

  if (!detail) {
    notFound();
  }

  const { patient } = detail;
  const isShared = Boolean(detail.isShared ?? patient.isShared);
  const records = isShared ? [] : await getPatientRecords(patient.id);

  return (
    <div>
      <PageHeader
        title={`New prescription for ${patient.fullName}`}
        description={
          isShared
            ? `This prescription will be saved under your hospital. Existing prescriptions from ${detail.sourceHospitalName || "the partner hospital"} remain read-only.`
            : "Add prescribing details and one or more medicines to the shared patient record."
        }
        actions={
          <Link
            href={`/dashboard/patients/${patient.id}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-green underline underline-offset-4"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to patient
          </Link>
        }
      />

      <Card className="mt-6 max-w-4xl">
        <PrescriptionForm patient={patient} records={records} />
      </Card>
    </div>
  );
}
