import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import StaffUserForm from "@/components/roles/StaffUserForm";
import { getRoles, getSession } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Add staff member",
};

export default async function AddStaffPage() {
  const session = await getSession();

  if (!session) {
    redirect("/api/auth/clear");
  }

  if (session.role !== "admin") {
    redirect("/dashboard/profile");
  }

  const roles = await getRoles();

  return (
    <div>
      <PageHeader
        title="Add staff member"
        description="Create a staff account and assign its initial role."
      />

      <Card className="mt-6 max-w-2xl">
        <StaffUserForm roles={roles} />
      </Card>
    </div>
  );
}
