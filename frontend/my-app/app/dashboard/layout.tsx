import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Sidebar from "@/components/dashboard/Sidebar";
import { backendFetch } from "@/lib/backend";
import { readToken } from "@/lib/auth-cookie";
import type { Hospital } from "@/lib/api";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const token = await readToken();

  if (!token) {
    redirect("/login");
  }

  let hospital: Hospital | null = null;

  try {
    const response = await backendFetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.ok) {
      const data = (await response.json()) as { hospital?: Hospital };
      hospital = data.hospital ?? null;
    }
  } catch {
    hospital = null;
  }

  if (!hospital) {
    redirect("/api/auth/clear");
  }

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <Sidebar hospitalName={hospital.name} />
      <main
        id="main-content"
        className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
      >
        {children}
      </main>
    </div>
  );
}
