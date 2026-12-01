export const HOSPITAL_LABEL_MODE: "names" | "numbered" = "names";
export const SHARE_REQUESTS_CHANGED_EVENT = "share-requests:changed";
const SHARE_CHANGED_STORAGE_KEY = "share-requests:changed-at";

export function broadcastShareChanged(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(SHARE_REQUESTS_CHANGED_EVENT));
  try {
    window.localStorage.setItem(SHARE_CHANGED_STORAGE_KEY, String(Date.now()));
  } catch {
    return;
  }
}

export function subscribeToShareChanges(handler: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === SHARE_CHANGED_STORAGE_KEY) {
      handler();
    }
  };
  window.addEventListener(SHARE_REQUESTS_CHANGED_EVENT, handler);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SHARE_REQUESTS_CHANGED_EVENT, handler);
    window.removeEventListener("storage", onStorage);
  };
}

export function hospitalLabel(name: string | null | undefined, index: number): string {
  return HOSPITAL_LABEL_MODE === "names" && name
    ? name
    : `Hospital ${index + 1}`;
}
