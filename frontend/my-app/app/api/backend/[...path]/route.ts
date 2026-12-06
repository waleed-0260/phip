import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend";
import { readToken } from "@/lib/auth-cookie";
import { ForbiddenError, type Permission } from "@/lib/permissions";
import {
  requirePermission,
  UnauthorizedError,
} from "@/lib/auth/require";

type RouteParams = { params: Promise<{ path: string[] }> };

function permissionFor(path: string[], method: string): Permission | null {
  const [, , resource, , subresource] = path;
  if (!resource) {
    return null;
  }

  const write = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";

  switch (resource) {
    case "dashboard":
      return "dashboard:view";
    case "profile":
      return "hospital:manage";
    case "audit":
      return "dashboard:view";
    case "roles":
    case "users":
      return "roles:manage";
    case "hospital-connections":
    case "hospital-share-requests":
      return "share:manage";
    case "share-requests": {
      const rest = path.slice(3);
      const ownerAction = rest.includes("approve") || rest.includes("reject") || rest.includes("revoke");
      const adminOnly = rest[0] === "incoming" || ownerAction;
      return adminOnly ? "share:manage" : "share:request";
    }
    case "records":
      return write ? "record:write" : "record:read";
    case "prescriptions":
      return write ? "prescription:write" : "prescription:read";
    case "patients":
      if (subresource === "records") {
        return write ? "record:write" : "record:read";
      }
      if (subresource === "prescriptions") {
        return write ? "prescription:write" : "prescription:read";
      }
      if (subresource === "share-status") {
        return "prescription:read";
      }
      return write ? "patient:write" : "patient:read";
    default:
      return null;
  }
}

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

  const permission = permissionFor(path, request.method);
  if (permission) {
    try {
      await requirePermission(permission, "action", { path: targetPath });
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        return NextResponse.json(
          { message: error.message },
          { status: 401 },
        );
      }
      if (error instanceof ForbiddenError) {
        return NextResponse.json(
          { message: error.message, permission: error.permission },
          { status: 403 },
        );
      }
      throw error;
    }
  }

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
