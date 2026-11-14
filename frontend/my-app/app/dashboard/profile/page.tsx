import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/dashboard/Card";
import DetailList from "@/components/dashboard/DetailList";
import PageHeader from "@/components/dashboard/PageHeader";
import ProfileForm from "@/components/forms/ProfileForm";
import { demoHospital, formatDate } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "Hospital profile",
};

export default function ProfilePage() {
  return (
    <div>
      <PageHeader
        title="Hospital profile"
        description="Manage the public details shown for this hospital workspace."
        actions={
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-green underline underline-offset-4"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to dashboard
          </Link>
        }
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title="Editable details">
          <ProfileForm hospital={demoHospital} />
        </Card>

        <Card title="Registration details">
          <DetailList
            items={[
              { label: "Hospital", value: demoHospital.name },
              {
                label: "License number",
                value: (
                  <span className="font-mono text-xs">
                    {demoHospital.license_number}
                  </span>
                ),
              },
              { label: "Owner", value: demoHospital.owner_name },
              { label: "Registered", value: formatDate(demoHospital.created_at) },
              {
                label: "Location",
                value: `${demoHospital.district}, ${demoHospital.province}`,
              },
            ]}
          />
          <p className="mt-5 border-t border-green-15 pt-4 text-xs leading-5 text-green-70">
            License numbers are permanent and cannot be changed from the profile
            form.
          </p>
        </Card>
      </div>
    </div>
  );
}
