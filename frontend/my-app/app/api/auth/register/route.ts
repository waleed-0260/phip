import { NextResponse, type NextRequest } from "next/server";
import { backendFetchWithRetry } from "@/lib/backend";
import { TOKEN_COOKIE, tokenCookieOptions } from "@/lib/auth-token";
import type { Hospital } from "@/lib/api";

type AuthPayload = {
  token?: string;
  hospital?: Hospital;
  message?: string;
};

export async function POST(request: NextRequest) {
  try {
    const response = await backendFetchWithRetry("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
    });

    const data = (await response.json().catch(() => ({}))) as AuthPayload;

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    if (!data.token) {
      return NextResponse.json(
        { message: "Unexpected response from the authentication server" },
        { status: 502 },
      );
    }

    const nextResponse = NextResponse.json(
      { hospital: data.hospital },
      { status: response.status },
    );
    nextResponse.cookies.set(TOKEN_COOKIE, data.token, tokenCookieOptions);
    return nextResponse;
  } catch (error) {
    console.error("Register proxy failed to reach backend:", error);
    return NextResponse.json(
      { message: "Unable to reach the authentication server" },
      { status: 502 },
    );
  }
}
