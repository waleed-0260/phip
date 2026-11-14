export const TOKEN_COOKIE = "phip_token";

export const TOKEN_MAX_AGE = 60 * 60 * 24 * 7;

export const tokenCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: TOKEN_MAX_AGE,
};
