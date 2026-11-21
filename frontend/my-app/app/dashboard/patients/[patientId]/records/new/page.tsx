import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import RecordForm from "@/components/forms/RecordForm";
import { requirePermission } from "@/lib/auth/require";
import { getPatient } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "New patient record",
};

export default async function NewPatientRecordPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  await requirePermission("record:write");

  const { patientId } = await params;
  const detail = await getPatient(patientId);

  if (!detail) {
    notFound();
  }

  const { patient } = detail;

  return (
    <div>
      <PageHeader
        title={`New record for ${patient.fullName}`}
        description="Patient-linked records can include structured clinical details in addition to the summary."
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

      <Card className="mt-6 max-w-3xl">
        <RecordForm patient={patient} />
      </Card>
    </div>
  );
}
