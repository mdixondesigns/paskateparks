import { NextResponse, type NextRequest } from "next/server";

import { TOKEN_COOKIE } from "@/app/login/cookies";

// Where the emailed link lands: /auth/confirm?token_hash=...
//
// Does NOT sign anyone in. Email scanners open links before people do, and
// that would use up the one-time token. It parks the token in a cookie and
// moves to /auth/finish, where a button press uses it. The redirect also keeps
// the token out of page URLs, which Google Analytics records.
//
// Works when the link opens in a different browser than the one that asked.
export function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if (!tokenHash) {
    return NextResponse.redirect(new URL("/login?error=expired", request.url));
  }

  const response = NextResponse.redirect(new URL("/auth/finish", request.url));
  response.cookies.set(TOKEN_COOKIE, tokenHash, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/auth",
    maxAge: 10 * 60,
  });
  return response;
}
