"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { AdminShell } from "@/components/AdminShell";
import { getServerSession, getSession, subscribeAuth } from "@/lib/auth";
import { useHydrated } from "@/lib/useHydrated";

export default function HospitalsLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeAuth, getSession, getServerSession);
  const hydrated = useHydrated();

  useEffect(() => {
    if (hydrated && !session) {
      router.replace("/login");
    }
  }, [hydrated, session, router]);

  if (!hydrated || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
        Loading…
      </div>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
