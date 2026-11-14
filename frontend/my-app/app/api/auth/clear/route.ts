import { NextResponse, type NextRequest } from "next/server";
import { TOKEN_COOKIE, tokenCookieOptions } from "@/lib/auth-token";

export async function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/login", request.url));
  response.cookies.set(TOKEN_COOKIE, "", { ...tokenCookieOptions, maxAge: 0 });
  return response;
}
