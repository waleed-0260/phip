import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import PatientRegisterForm from "@/components/forms/PatientRegisterForm";
import { requirePermission } from "@/lib/auth/require";

export const metadata: Metadata = {
  title: "Register patient",
};

export default async function RegisterPatientPage() {
  await requirePermission("patient:write");

  return (
    <div>
      <PageHeader
        title="Register patient"
        description="Create a new shared patient identity or link this hospital to an existing one."
        actions={
          <Link
            href="/dashboard/patients"
            className="inline-flex items-center gap-2 text-sm font-semibold text-green underline underline-offset-4"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to patients
          </Link>
        }
      />

      <Card className="mt-6 max-w-3xl">
        <PatientRegisterForm />
      </Card>
    </div>
  );
}
