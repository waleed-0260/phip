import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import PatientEditForm from "@/components/forms/PatientEditForm";
import PatientLinkForm from "@/components/forms/PatientLinkForm";
import { requirePermission } from "@/lib/auth/require";
import { getPatient } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Edit patient",
};

export default async function EditPatientPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  await requirePermission("patient:write");

  const { patientId } = await params;
  const detail = await getPatient(patientId);

  if (!detail) {
    notFound();
  }

  const { patient } = detail;
  const isShared = Boolean(detail.isShared ?? patient.isShared);

  return (
    <div>
      <PageHeader
        title={`Edit ${patient.fullName}`}
        description="Update shared demographics or this hospital's link to the patient."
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

      <div className="mt-6 space-y-6">
        {isShared ? (
          <Card title="Shared patient details" className="max-w-3xl">
            <p className="text-sm leading-6 text-green-70">
              This patient is shared from a partner hospital. Demographics and the
              hospital link are read-only here. You can still add a new prescription
              from the patient detail page.
            </p>
          </Card>
        ) : (
          <>
            {patient.createdByThisHospital ? (
              <Card title="Patient details" className="max-w-3xl">
                <PatientEditForm patient={patient} />
              </Card>
            ) : (
              <Card title="Shared patient details" className="max-w-3xl">
                <p className="text-sm leading-6 text-green-70">
                  This patient was created by another hospital. Shared demographic
                  details are read-only here; only the creating hospital can edit
                  them.
                </p>
              </Card>
            )}

            <Card title="Hospital link" className="max-w-3xl">
              <PatientLinkForm patient={patient} />
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
