import { NextResponse, type NextRequest } from "next/server";
import { backendFetchWithRetry } from "@/lib/backend";
import { TOKEN_COOKIE, tokenCookieOptions } from "@/lib/auth-token";
import type { AuthResponse } from "@/lib/api";

type StaffLoginPayload = AuthResponse & {
  token?: string;
  message?: string;
};

export async function POST(request: NextRequest) {
  try {
    const response = await backendFetchWithRetry("/api/auth/staff/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
    });

    const data = (await response.json().catch(() => ({}))) as StaffLoginPayload;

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
      {
        hospital: data.hospital,
        staff: data.staff ?? null,
        role: data.role ?? null,
      },
      { status: response.status },
    );
    nextResponse.cookies.set(TOKEN_COOKIE, data.token, tokenCookieOptions);
    return nextResponse;
  } catch (error) {
    console.error("Staff login proxy failed to reach backend:", error);
    return NextResponse.json(
      { message: "Unable to reach the authentication server" },
      { status: 502 },
    );
  }
}
