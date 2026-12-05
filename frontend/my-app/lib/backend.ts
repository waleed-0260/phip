const apiUrl = (
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "https://phip-api.muhammadwaleedahsan43.workers.dev/"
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

export async function backendFetchWithRetry(
  path: string,
  init?: RequestInit,
  retries = 1,
): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await backendFetch(path, init);
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
  }

  throw lastError;
}
