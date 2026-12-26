"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { EMAIL_COOKIE, TOKEN_COOKIE } from "./cookies";

// Passwordless sign-in (docs/designs/accounts-and-photos-v2.md, phase 1).
// Supabase Auth does all of it; nothing here handles a credential itself.
// Errors travel as query params so the pages stay server components.
//
//   Google ──▶ /auth/callback ────────────────────────────┐
//   email  ──▶ link ──▶ /auth/confirm ──▶ /auth/finish ───┼──▶ /account
//          └─▶ code typed on /login?sent=1 ───────────────┘    (or /welcome)

const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
} as const;

export async function googleSignInAction(): Promise<void> {
  // From the request, so localhost, previews and production each return to
  // themselves. Supabase's redirect allowlist is the enforcement layer.
  const origin = (await headers()).get("origin") ?? "";

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function emailSignInAction(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim();

  const supabase = await createClient();
  // Creates the account if there isn't one. New and returning people get the
  // same response, so this never reveals who has an account.
  const { error } = await supabase.auth.signInWithOtp({ email });
  if (error) {
    redirect(`/login?error=${error.code === "over_email_send_rate_limit" ? "wait" : "email"}`);
  }

  // Remembered for the code form. A cookie, not the URL: page URLs go to
  // Google Analytics.
  (await cookies()).set(EMAIL_COOKIE, email, { ...cookieBase, path: "/login", maxAge: 60 * 60 });
  redirect("/login?sent=1");
}

export async function codeSignInAction(formData: FormData): Promise<void> {
  const token = String(formData.get("code") ?? "").replace(/\s/g, "");
  const jar = await cookies();
  const email = jar.get(EMAIL_COOKIE)?.value;
  if (!email) redirect("/login?error=expired");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) redirect("/login?sent=1&error=code");

  jar.delete({ name: EMAIL_COOKIE, path: "/login" });
  redirect("/account");
}

export async function linkSignInAction(): Promise<void> {
  const jar = await cookies();
  const tokenHash = jar.get(TOKEN_COOKIE)?.value;
  jar.delete({ name: TOKEN_COOKIE, path: "/auth" });
  if (!tokenHash) redirect("/login?error=expired");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
  redirect(error ? "/login?error=expired" : "/account");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
