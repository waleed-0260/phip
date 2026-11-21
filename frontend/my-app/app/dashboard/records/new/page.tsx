import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import RecordForm from "@/components/forms/RecordForm";
import { requirePermission } from "@/lib/auth/require";

export const metadata: Metadata = {
  title: "New record",
};

export default async function NewRecordPage() {
  await requirePermission("record:write");

  return (
    <div>
      <PageHeader
        title="New hospital record"
        description="Create a record with a free-text patient name and identifier. To add a structured record to a linked patient, start from that patient's page."
        actions={
          <Link
            href="/dashboard/records"
            className="inline-flex items-center gap-2 text-sm font-semibold text-green underline underline-offset-4"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to records
          </Link>
        }
      />

      <Card className="mt-6 max-w-3xl">
        <RecordForm />
      </Card>

      <p className="mt-4 max-w-3xl text-sm leading-6 text-green-70">
        Looking for a patient-linked record?{" "}
        <Link
          href="/dashboard/patients"
          className="font-semibold text-green underline underline-offset-4"
        >
          Choose a patient
        </Link>{" "}
        and use the record action on their page.
      </p>
    </div>
  );
}
