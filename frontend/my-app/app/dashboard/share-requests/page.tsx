import type { Metadata } from "next";
import PageHeader from "@/components/dashboard/PageHeader";
import { requirePermission } from "@/lib/auth/require";

export const metadata: Metadata = { title: "National Network" };

export default async function NationalNetworkPage() {
  const session = await requirePermission("dashboard:view");

  return (
    <PageHeader
      title="National Network"
      description={`${session.hospital.name} is an approved participant. Patient information is available to authorized staff under the patient's national sharing consent.`}
    />
  );
}
