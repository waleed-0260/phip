import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Sidebar from "@/components/dashboard/Sidebar";
import { getSession } from "@/lib/server-api";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/api/auth/clear");
  }

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <Sidebar
        hospitalName={session.hospital.name}
        role={session.role}
        staffName={session.staff?.name ?? null}
      />
      <main
        id="main-content"
        className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
      >
        {children}
      </main>
    </div>
  );
}
