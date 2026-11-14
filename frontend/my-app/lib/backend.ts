const apiUrl = (
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:5000"
).replace(/\/$/, "");

export function backendFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return fetch(`${apiUrl}${path}`, {
    cache: "no-store",
    ...init,
  });
}
