import { NextResponse, type NextRequest } from "next/server";
import { backendFetchWithRetry } from "@/lib/backend";
import type { Hospital } from "@/lib/api";

type RegisterPayload = {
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

    const data = (await response.json().catch(() => ({}))) as RegisterPayload;

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Register proxy failed to reach backend:", error);
    return NextResponse.json(
      { message: "Unable to reach the authentication server" },
      { status: 502 },
    );
  }
}
