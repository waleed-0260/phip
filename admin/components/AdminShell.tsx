"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import {
  clearSession,
  getServerSession,
  getSession,
  subscribeAuth,
} from "@/lib/auth";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeAuth, getSession, getServerSession);

  function handleSignOut() {
    clearSession();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link
              href="/hospitals"
              className="text-sm font-semibold tracking-tight text-zinc-900"
            >
              PHIP Admin
            </Link>
            <nav className="flex items-center gap-1">
              <Link
                href="/hospitals"
                className="rounded-md px-3 py-1.5 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              >
                Hospitals
              </Link>
              <Link
                href="/activity"
                className="rounded-md px-3 py-1.5 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              >
                Activity
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {session ? (
              <span className="hidden text-sm text-zinc-500 sm:inline">
                {session.name}
                {session.email ? ` · ${session.email}` : ""}
              </span>
            ) : null}
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
