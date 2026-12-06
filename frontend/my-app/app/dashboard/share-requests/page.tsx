import type { Metadata } from "next";
import PageHeader from "@/components/dashboard/PageHeader";
import ShareRequestsBoard from "@/components/sharing/ShareRequestsBoard";
import HospitalConnectionsBoard from "@/components/sharing/HospitalConnectionsBoard";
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
        description="Manage approved hospital connections and individual patient sharing."
      />
      {can(session.role, "share:manage") ? (
        <div className="mt-6"><HospitalConnectionsBoard hospitalId={session.hospital.id} /></div>
      ) : null}
      <div className="mt-6">
        <ShareRequestsBoard canManage={can(session.role, "share:manage")} />
      </div>
    </div>
  );
}
