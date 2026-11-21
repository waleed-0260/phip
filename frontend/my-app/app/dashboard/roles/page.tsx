import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ButtonLink from "@/components/ButtonLink";
import Card from "@/components/dashboard/Card";
import PageHeader from "@/components/dashboard/PageHeader";
import StaffRoleRow from "@/components/roles/StaffRoleRow";
import { formatDateTime, formatRole } from "@/lib/format";
import { getRoles, getSession, getStaffUsers } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Assign roles",
};

export default async function AssignRolesPage() {
  const session = await getSession();

  if (!session) {
    redirect("/api/auth/clear");
  }

  if (session.role !== "admin") {
    redirect("/dashboard/profile");
  }

  const [roles, users] = await Promise.all([getRoles(), getStaffUsers()]);

  return (
    <div>
      <PageHeader
        title="Assign roles"
        description="Manage staff access for this hospital. Role changes take effect immediately."
        actions={
          <ButtonLink href="/dashboard/roles/new">Add staff member</ButtonLink>
        }
      />

      <Card className="mt-6">
        <p className="border-b border-green-15 py-3 text-xs text-green-70">
          {users.length} staff account{users.length === 1 ? "" : "s"}.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-green-15 text-xs font-semibold uppercase tracking-wide text-green-70">
                <th scope="col" className="pb-3 pr-4">
                  Name
                </th>
                <th scope="col" className="px-4 pb-3">
                  Email
                </th>
                <th scope="col" className="px-4 pb-3">
                  Role
                </th>
                <th scope="col" className="px-4 pb-3">
                  Status
                </th>
                <th scope="col" className="px-4 pb-3">
                  Added
                </th>
                <th scope="col" className="pb-3 pl-4 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-15">
              {users.map((user) => (
                <tr key={user.id}>
                  <td className="py-4 pr-4 font-semibold text-green">{user.name}</td>
                  <td className="px-4 py-4 text-green-70">{user.email}</td>
                  <td className="px-4 py-4 text-green-70">
                    {formatRole(user.role)}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${
                        user.status === "active"
                          ? "bg-mint text-green"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {user.status === "active" ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-xs text-green-70">
                    {formatDateTime(user.created_at)}
                  </td>
                  <td className="py-4 pl-4">
                    <StaffRoleRow
                      user={user}
                      roles={roles}
                      currentStaffId={session.staff?.id ?? null}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
