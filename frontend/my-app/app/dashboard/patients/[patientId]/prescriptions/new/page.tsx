import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import PrescriptionForm from "@/components/forms/PrescriptionForm";
import { getDemoPatient, getPatientRecords } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "New prescription",
};

export default async function NewPrescriptionPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const { patientId } = await params;
  const patient = getDemoPatient(patientId);

  if (!patient) {
    notFound();
  }

  const records = getPatientRecords(patient.id);

  return (
    <div>
      <PageHeader
        title={`New prescription for ${patient.fullName}`}
        description="Add prescribing details and one or more medicines to the shared patient record."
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
