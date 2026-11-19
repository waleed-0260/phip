import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend";
import { readToken } from "@/lib/auth-cookie";
import { TOKEN_COOKIE, tokenCookieOptions } from "@/lib/auth-token";

export async function GET() {
  const token = await readToken();

  if (!token) {
    return NextResponse.json(
      { message: "Not authorized, no session found" },
      { status: 401 },
    );
  }

  try {
    const response = await backendFetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const nextResponse = NextResponse.json(data, {
        status: response.status,
      });

      if (response.status === 401) {
        nextResponse.cookies.set(TOKEN_COOKIE, "", {
          ...tokenCookieOptions,
          maxAge: 0,
        });
      }

      return nextResponse;
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("Session proxy failed to reach backend:", error);
    return NextResponse.json(
      { message: "Unable to reach the authentication server" },
      { status: 502 },
    );
  }
}
