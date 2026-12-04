import { NextResponse, type NextRequest } from "next/server";
import { backendFetchWithRetry } from "@/lib/backend";

export async function POST(request: NextRequest) {
  try {
    const response = await backendFetchWithRetry(
      "/api/auth/hospital/forgot-password",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for":
            request.headers.get("x-forwarded-for") ??
            request.headers.get("x-real-ip") ??
            "",
        },
        body: await request.text(),
      },
    );

    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Forgot password proxy failed to reach backend:", error);
    return NextResponse.json(
      { message: "Unable to reach the authentication server" },
      { status: 502 },
    );
  }
}
