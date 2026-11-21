"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import Logo from "./Logo";
import ButtonLink, { buttonStyles } from "./ButtonLink";
import { navLinks } from "@/lib/config";
import { getMe, logout } from "@/lib/api";
import {
  AUTH_EVENT,
  clearAuth,
  getAuth,
  saveAuth,
  type StoredAuth,
} from "@/lib/auth";

export default function Header() {
  const [auth, setAuth] = useState<StoredAuth | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => setAuth(getAuth());

    syncAuth();

    if (getAuth()) {
      getMe()
        .then(({ hospital }) => {
          saveAuth({ hospital });
          setAuth({ hospital });
        })
        .catch(() => {
          clearAuth();
          setAuth(null);
        });
    }

    window.addEventListener(AUTH_EVENT, syncAuth);
    window.addEventListener("storage", syncAuth);

    return () => {
      window.removeEventListener(AUTH_EVENT, syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      clearAuth();
      setAuth(null);
      setIsOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-green-15 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Logo />

        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-sm font-medium text-green-70 transition-colors duration-200 ease-out hover:text-green"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:gap-3">
          {auth ? (
            <>
              <Link
                href="/dashboard"
                className="max-w-32 truncate text-xs font-semibold text-green underline-offset-4 hover:underline sm:max-w-40 sm:text-sm"
              >
                {auth.hospital.name}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className={buttonStyles("outline")}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <ButtonLink href="/register">
                Register
              </ButtonLink>
              <ButtonLink
                href="/staff-login"
                variant="outline"
              >
                Staff login
              </ButtonLink>
              <ButtonLink
                href="/login"
                variant="outline"
              >
                Login
              </ButtonLink>
            </>
          )}

          <button
            type="button"
            aria-label={isOpen ? "Close menu" : "Open menu"}
            aria-expanded={isOpen}
            aria-controls="mobile-navigation"
            onClick={() => setIsOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-green-15 text-green transition-colors duration-200 ease-out hover:bg-mint md:hidden"
          >
            {isOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {isOpen ? (
        <div
          id="mobile-navigation"
          className="border-t border-green-15 bg-white px-4 py-4 md:hidden"
        >
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className="rounded-md px-3 py-3 text-sm font-medium text-green transition-colors duration-200 ease-out hover:bg-mint"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}

