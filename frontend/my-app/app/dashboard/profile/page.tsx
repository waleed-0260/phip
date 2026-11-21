import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/dashboard/Card";
import DetailList from "@/components/dashboard/DetailList";
import PageHeader from "@/components/dashboard/PageHeader";
import ProfileForm from "@/components/forms/ProfileForm";
import { requirePermission } from "@/lib/auth/require";
import { formatDate } from "@/lib/format";
import { getProfile } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Hospital profile",
};

export default async function ProfilePage() {
  await requirePermission("hospital:manage");

  const hospital = await getProfile();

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
          <ProfileForm hospital={hospital} />
        </Card>

        <Card title="Registration details">
          <DetailList
            items={[
              { label: "Hospital", value: hospital.name },
              {
                label: "License number",
                value: (
                  <span className="font-mono text-xs">
                    {hospital.license_number}
                  </span>
                ),
              },
              { label: "Owner", value: hospital.owner_name },
              { label: "Registered", value: formatDate(hospital.created_at) },
              {
                label: "Location",
                value: `${hospital.district}, ${hospital.province}`,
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
