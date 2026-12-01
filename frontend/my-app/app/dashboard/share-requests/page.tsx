import type { Metadata } from "next";
import PageHeader from "@/components/dashboard/PageHeader";
import ShareRequestsBoard from "@/components/sharing/ShareRequestsBoard";
import { requirePermission } from "@/lib/auth/require";
import { can } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Share Requests",
};

export default async function ShareRequestsPage() {
  const session = await requirePermission("share:request");

  return (
    <div>
      <PageHeader
        title="Share Requests"
        description="Review requests to share prescriptions with other hospitals and track your own."
      />
      <div className="mt-6">
        <ShareRequestsBoard canManage={can(session.role, "share:manage")} />
      </div>
    </div>
  );
}
