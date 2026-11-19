export type SearchParams = Record<string, string | string[] | undefined>;

export function single(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function positiveInt(value: string, fallback: number, max = 100): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

export function nonnegativeInt(value: string): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
}

export function pageHref(
  basePath: string,
  params: SearchParams,
  changes: Record<string, string | number>,
): string {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const current = single(value);
    if (current) {
      next.set(key, current);
    }
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === "" || value === 0) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
  }
  const query = next.toString();
  return `${basePath}${query ? `?${query}` : ""}`;
}
