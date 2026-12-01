import type { AdminSession } from "./types";

const SESSION_KEY = "phip_admin_session";

const listeners = new Set<() => void>();

let cachedRaw: string | null = null;
let cachedSession: AdminSession | null = null;
let hasCache = false;

function parseSession(raw: string | null): AdminSession | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<AdminSession> | null;
    if (!parsed || typeof parsed.token !== "string" || !parsed.token) {
      return null;
    }

    return {
      token: parsed.token,
      name: parsed.name ?? "Administrator",
      email: parsed.email ?? "",
      role: parsed.role ?? "admin",
    };
  } catch {
    return null;
  }
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function getSession(): AdminSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!hasCache || raw !== cachedRaw) {
    hasCache = true;
    cachedRaw = raw;
    cachedSession = parseSession(raw);
  }

  return cachedSession;
}

export function getServerSession(): AdminSession | null {
  return null;
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);

  function handleStorage(event: StorageEvent) {
    if (event.key === null || event.key === SESSION_KEY) {
      listener();
    }
  }

  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function saveSession(session: AdminSession): void {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  emitChange();
}

export function clearSession(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.removeItem(SESSION_KEY);
  emitChange();
}

export function getToken(): string | null {
  return getSession()?.token ?? null;
}
