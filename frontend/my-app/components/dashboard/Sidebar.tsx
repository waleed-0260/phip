"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Building2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Share2,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import Logo from "@/components/Logo";
import { getIncomingShareRequestCount, getPendingHospitalConnectionCount, logout } from "@/lib/api";
import { clearAuth } from "@/lib/auth";
import { can, type Permission, type Role } from "@/lib/permissions";
import { subscribeToShareChanges } from "@/lib/sharing";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission: Permission;
};

const NAV: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    permission: "dashboard:view",
  },
  {
    href: "/dashboard/patients",
    label: "Patients",
    icon: Users,
    permission: "patient:read",
  },
  {
    href: "/dashboard/records",
    label: "Records",
    icon: FileText,
    permission: "record:read",
  },
  {
    href: "/dashboard/prescriptions",
    label: "Prescriptions",
    icon: ClipboardList,
    permission: "prescription:read",
  },
  {
    href: "/dashboard/share-requests",
    label: "Share Requests",
    icon: Share2,
    permission: "share:request",
  },
  {
    href: "/dashboard/audit",
    label: "Audit log",
    icon: ScrollText,
    permission: "audit:read",
  },
  {
    href: "/dashboard/roles",
    label: "Assign roles",
    icon: ShieldCheck,
    permission: "roles:manage",
  },
  {
    href: "/dashboard/profile",
    label: "Hospital profile",
    icon: Building2,
    permission: "hospital:manage",
  },
];

export default function Sidebar({
  hospitalName,
  role,
  staffName,
}: {
  hospitalName: string;
  role: Role | null;
  staffName?: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const visibleNav = NAV.filter((item) => can(role, item.permission));
  const canManageShares = can(role, "share:manage");
  const [pendingShares, setPendingShares] = useState(0);
  const pendingBadge = canManageShares ? pendingShares : 0;

  useEffect(() => {
    if (!canManageShares) {
      return;
    }

    let active = true;
    let inFlight = false;
    let queued = false;

    const load = async () => {
      if (inFlight) {
        queued = true;
        return;
      }
      inFlight = true;
      try {
        const [data, hospitalData] = await Promise.all([
          getIncomingShareRequestCount("pending"),
          getPendingHospitalConnectionCount(),
        ]);
        if (active) {
          setPendingShares(data.total + hospitalData.total);
        }
      } catch {
        if (active) {
          setPendingShares(0);
        }
      } finally {
        inFlight = false;
        if (queued && active) {
          queued = false;
          void load();
        }
      }
    };

    void load();
    const unsubscribe = subscribeToShareChanges(() => void load());
    return () => {
      active = false;
      unsubscribe();
    };
  }, [canManageShares]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      clearAuth();
      router.replace("/login");
      router.refresh();
    }
  };

  return (
    <aside className="border-b border-white/15 bg-green text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
      <div className="px-4 py-4 sm:px-6">
        <Logo variant="white" />
        <div className="mt-4 rounded-md bg-white/10 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-mint">Workspace</p>
          <p className="mt-1 truncate text-sm font-semibold">{hospitalName}</p>
          {staffName ? (
            <p className="mt-1 truncate text-xs leading-5 text-mint">
              {staffName} · {role?.replace("_", " ") ?? "staff"}
            </p>
          ) : null}
          <p className="mt-1 text-xs leading-5 text-mint">
            Demo data - sample patient records
          </p>
        </div>
      </div>

      <nav
        aria-label="Dashboard"
        className="flex gap-1 overflow-x-auto px-2 pb-3 lg:flex-col lg:overflow-visible lg:px-3 lg:pb-4"
      >
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/dashboard"
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200 ease-out ${
                isActive ? "bg-white text-green" : "text-mint hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
              {item.label}
              {item.href === "/dashboard/share-requests" && pendingBadge > 0 ? (
                <span
                  className={`ml-auto inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold ${
                    isActive ? "bg-green text-white" : "bg-white text-green"
                  }`}
                >
                  {pendingBadge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-wrap items-center gap-3 border-t border-white/15 px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="text-xs font-semibold text-mint underline underline-offset-4 hover:text-white"
        >
          Back to site
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint underline underline-offset-4 hover:text-white"
        >
          <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
          Logout
        </button>
      </div>
    </aside>
  );
}
