import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend";
import { readToken } from "@/lib/auth-cookie";

type RouteParams = { params: Promise<{ path: string[] }> };

async function forward(request: NextRequest, { params }: RouteParams) {
  const token = await readToken();

  if (!token) {
    return NextResponse.json(
      { message: "Not authorized, no session found" },
      { status: 401 },
    );
  }

  const { path } = await params;
  const targetPath = `/api/${path.join("/")}${request.nextUrl.search}`;

  const headers = new Headers();
  headers.set("Authorization", `Bearer ${token}`);

  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  }

  const init: RequestInit = {
    method: request.method,
    headers,
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.text();
  }

  try {
    const response = await backendFetch(targetPath, init);
    const body = await response.text();

    const responseHeaders = new Headers();
    const responseType = response.headers.get("content-type");
    if (responseType) {
      responseHeaders.set("Content-Type", responseType);
    }

    return new NextResponse(body || null, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Backend proxy failed to reach backend:", error);
    return NextResponse.json(
      { message: "Unable to reach the API server" },
      { status: 502 },
    );
  }
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
