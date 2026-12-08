import { NextResponse } from "next/server";

export const TOKEN_COOKIE = "ck_token";
export const EMAIL_COOKIE = "ck_email";
const MAX_AGE = 60 * 60 * 24 * 7;

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE,
  };
}

/** Stores the tenant JWT in an httpOnly cookie; the browser can only read the email. */
export function withSession(token: string, email: string) {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(TOKEN_COOKIE, token, cookieOptions());
  response.cookies.set(EMAIL_COOKIE, email, { ...cookieOptions(), httpOnly: false });
  return response;
}

export function clearSession() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(TOKEN_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  response.cookies.set(EMAIL_COOKIE, "", { ...cookieOptions(), httpOnly: false, maxAge: 0 });
  return response;
}

/** Forwards a backend failure to the browser without exposing the JWT. */
export function failure(message: string, status: number) {
  return NextResponse.json({ error: message }, { status: status === 0 || status === 200 ? 502 : status });
}
