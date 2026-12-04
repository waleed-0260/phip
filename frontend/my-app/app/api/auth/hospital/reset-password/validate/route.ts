import { NextResponse, type NextRequest } from "next/server";
import { backendFetchWithRetry } from "@/lib/backend";

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token") ?? "";
    const response = await backendFetchWithRetry(
      `/api/auth/hospital/reset-password/validate?token=${encodeURIComponent(token)}`,
      {
        headers: {
          "x-forwarded-for":
            request.headers.get("x-forwarded-for") ??
            request.headers.get("x-real-ip") ??
            "",
        },
      },
    );

    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Validate reset token proxy failed to reach backend:", error);
    return NextResponse.json(
      { message: "Unable to reach the authentication server" },
      { status: 502 },
    );
  }
}
