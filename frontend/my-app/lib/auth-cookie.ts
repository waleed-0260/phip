import { cookies } from "next/headers";
import { TOKEN_COOKIE } from "./auth-token";

export async function readToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(TOKEN_COOKIE)?.value ?? null;
}
